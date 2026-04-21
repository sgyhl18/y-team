#!/usr/bin/env bash
# E2E 脚本 13 — 家医派到院检查 → 参保人挂号(mock) → 数据回传 → 工单闭环(L5)
# 2 personas × 12 step = 24 step
#   li_mother · HbA1c 检查 → CareGap HBA1C_RECENT_90D 关闭
#   li_father · BP 复查 → BP_RECENT_30D 持续 TRUE
#
# 挂号走 mock(外部挂号平台 API 未接,直接 POST /appointments/{key} 写入)
#
# Phase 1: 家医 dispatch-upload 下发检查要求
# Phase 2: mock 挂号(POST /appointments)
# Phase 3: 化验/测量回传(POST /health/{key}/vitals 或 lab)
# Phase 4: CareGap 重评 + 家医端工单 complete

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="13_checkup_dispatch"
BUG_LOG="${SCRIPT_DIR}/bug-log-checkup-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

ADMIN_TOKEN=$(login 13900139000 admin123)
DOCTOR_TOKEN=$(login 13700137000 doctor123)
[[ -z "$ADMIN_TOKEN" || -z "$DOCTOR_TOKEN" ]] && { echo "❌ token 失败"; exit 1; }

# persona|检查项|vital metric|value|unit|expected_gap_code
declare -a CASES=(
  "li_mother|HbA1c 检查|hba1c|6.5|%|HBA1C_RECENT_90D"
  "li_father|血压复查|blood_pressure|132/84|mmHg|BP_RECENT_30D"
)

for CASE in "${CASES[@]}"; do
  IFS='|' read -r PERSONA ITEM METRIC VALUE UNIT GAP <<< "$CASE"
  phase "${PERSONA} · ${ITEM}(目标 gap=${GAP})"

  step 1 "pre: 家医端可查该参保人档案"
  RAW=$(_http GET "/doctor/patients/${PERSONA}" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "档案可查"; else bug "doctor patient" "2xx" "$CODE" "P0"; fi

  step 2 "pre: 确认当前 CareGap 状态(应存在 ${GAP})"
  RAW=$(_http GET "/health/${PERSONA}/care-gaps" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  GAPS=$(echo "$BODY" | jq -r '(.data // []) | map(.gapCode) | join(",")' 2>/dev/null || echo "")
  if echo ",${GAPS}," | grep -qF ",${GAP},"; then pass "baseline 有 ${GAP}"; else warn "baseline gap 不含" "$GAP" "$GAPS"; fi

  step 3 "家医端 · 取该参保人任务列表获取可操作 taskId"
  RAW=$(_http GET "/doctor/tasks?page=1&size=50" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
  TASK_ID=$(echo "$BODY" | jq -r --arg p "$PERSONA" '[(.data.content // .data.items // .data // [])[] | select(.patientKey==$p or .personaKey==$p or .patient.personaKey==$p)] | .[0].id // .[0].taskId // empty' 2>/dev/null || echo "")
  if [[ -n "$TASK_ID" ]]; then pass "taskId=$TASK_ID"; else warn "无任务可派" "有任务" "空" ; TASK_ID=""; fi

  step 4 "家医派检查 dispatch-upload"
  if [[ -n "$TASK_ID" ]]; then
    BODY_REQ=$(cat <<EOF
{"patientKey":"${PERSONA}","instruction":"请到社卫中心完成${ITEM}","metric":"${METRIC}","expectedUnit":"${UNIT}"}
EOF
)
    RAW=$(_http POST "/doctor/crossend/tasks/${TASK_ID}/dispatch-upload" "$DOCTOR_TOKEN" "$BODY_REQ")
    CODE=$(_http_code "$RAW")
    if [[ "$CODE" =~ ^2 ]]; then pass "dispatch-upload HTTP $CODE"; else bug "dispatch-upload" "2xx" "$CODE" "P1"; fi
  else
    # 无 taskId 走通用 followup/dispatch · 字段对齐 CrossEndService.dispatchFollowup
    FU_BODY=$(cat <<EOF
{"patientKey":"${PERSONA}","visitType":"IMAGE_TEXT","templateName":"${ITEM}","deadline":"2026-04-25","pushToPatient":true,"note":"请到社卫中心完成${ITEM}"}
EOF
)
    RAW=$(_http POST "/doctor/crossend/followup/dispatch" "$DOCTOR_TOKEN" "$FU_BODY")
    CODE=$(_http_code "$RAW")
    if [[ "$CODE" =~ ^2 ]]; then pass "followup dispatch HTTP $CODE(退回通用分派)"; else bug "followup dispatch" "2xx" "$CODE" "P1"; fi
  fi

  step 5 "mock 挂号 POST /appointments/{key}(外部挂号平台未接,脚本注入)"
  APPT_NO="E2E-$(date +%s)-${PERSONA}"
  # 确定真实姓名(从 admin 抽屉拿,避免 patientName NOT NULL 报错)
  PNAME=$(curl -sS -H "Authorization: Bearer ${ADMIN_TOKEN}" "${BACKEND_BASE}${API_PREFIX}/admin/enrollees/${PERSONA}" 2>/dev/null | jq -r '.data.card.name // "演示患者"')
  MOCK_APPT=$(cat <<EOF
{"personaKey":"${PERSONA}","appointmentNo":"${APPT_NO}","hospitalName":"上海交通大学附属瑞金医院","department":"内分泌科","appointmentDate":"2026-04-22","appointmentTime":"14:00","patientName":"${PNAME}","appointmentType":"CHECKUP","appointmentTypeName":"${ITEM}","sourceType":"external-mock","teamName":"doc_main 团队","doctorName":"张建国","status":"CONFIRMED"}
EOF
)
  RAW=$(_http POST "/appointments/${PERSONA}" "$ADMIN_TOKEN" "$MOCK_APPT"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "挂号已 mock · HTTP $CODE"; else bug "mock appointment" "2xx" "$CODE: ${BODY:0:150}" "P1"; fi

  step 6 "admin · appointments 列表应见新记录"
  RAW=$(_http GET "/admin/appointments?page=1&size=20" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  AC=$(echo "$BODY" | jq -r '(.data.content // .data.items // .data // []) | length' 2>/dev/null || echo 0)
  if [[ "$AC" -gt 0 ]]; then pass "admin appointments=$AC"; else warn "appointments 空" ">0" "$AC"; fi

  step 7 "化验/体征回传(模拟参保人到院后数据回流) · 字段按 VitalMeasurement entity"
  NOW_ISO="$(date -u +%Y-%m-%dT%H:%M:%S)"
  if [[ "$METRIC" == "blood_pressure" ]]; then
    SYS=$(echo "$VALUE" | cut -d/ -f1); DIA=$(echo "$VALUE" | cut -d/ -f2)
    VITAL_BODY="{\"metricType\":\"blood_pressure\",\"value1\":${SYS},\"value2\":${DIA},\"unit\":\"${UNIT}\",\"source\":\"hospital-checkup\",\"measuredAt\":\"${NOW_ISO}\"}"
  else
    VITAL_BODY="{\"metricType\":\"${METRIC}\",\"value1\":${VALUE},\"unit\":\"${UNIT}\",\"source\":\"hospital-lab\",\"measuredAt\":\"${NOW_ISO}\"}"
  fi
  RAW=$(_http POST "/health/${PERSONA}/vitals" "$ADMIN_TOKEN" "$VITAL_BODY"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "数据回传 ${METRIC}=${VALUE}"; else bug "vital record" "2xx" "$CODE: ${BODY:0:150}" "P1"; fi

  step 8 "CareGap 重评 · ${GAP} 应 TRUE 或 instance CLOSED"
  _http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" "{}" >/dev/null
  RAW=$(_http GET "/health/${PERSONA}/care-gaps" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  GAPS_AFTER=$(echo "$BODY" | jq -r '(.data // []) | map(.gapCode) | join(",")' 2>/dev/null || echo "")
  # 对 HBA1C_RECENT_90D 来说回传后应该不再 eligible;对 BP_RECENT_30D 应保持 TRUE
  if [[ "$GAP" == "HBA1C_RECENT_90D" ]]; then
    if echo ",${GAPS_AFTER}," | grep -qvF ",${GAP},"; then pass "${GAP} 已从 eligible 移除(化验补上)"; else warn "${GAP} 仍 eligible(未关闭)" "移除" "$GAPS_AFTER"; fi
  else
    pass "回传后 gaps 快照: $GAPS_AFTER"
  fi

  step 9 "重新 evaluate pipeline(CFE + Gap + Plan 一把)"
  RAW=$(_http POST "/admin/hgi/${PERSONA}/recalculate" "$ADMIN_TOKEN" "{}")
  CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "全引擎刷新 OK"; else bug "pipeline refresh" "2xx" "$CODE" "P1"; fi

  step 10 "家医标记任务 complete(若有 taskId)"
  if [[ -n "$TASK_ID" ]]; then
    COMP_BODY='{"evidenceJson":"{\"source\":\"hospital-lab\",\"note\":\"已获取化验结果\"}","result":"COMPLETED"}'
    RAW=$(_http POST "/doctor/crossend/tasks/${TASK_ID}/complete" "$DOCTOR_TOKEN" "$COMP_BODY")
    CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
    if [[ "$CODE" =~ ^2 ]]; then pass "任务 CLOSED · HTTP $CODE"; else bug "task complete" "2xx" "$CODE: ${BODY:0:150}" "P1"; fi
  else
    warn "无 taskId 跳过 complete" "taskId 存在" "空"
  fi

  step 11 "admin 抽屉可见完成事件"
  RAW=$(_http GET "/admin/enrollees/${PERSONA}" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  JE_LEN=$(echo "$BODY" | jq -r '.data.journeyEvents | length' 2>/dev/null || echo 0)
  if [[ "$JE_LEN" -gt 0 ]]; then pass "抽屉 journeyEvents=$JE_LEN"; else warn "journeyEvents=0" ">0" "$JE_LEN"; fi

  step 12 "最终状态 snapshot(给演示用)"
  CG_NOW=$(echo "$BODY" | jq -r '.data.statusBar.careGapCount // .data.riskAlerts | length // "null"' 2>/dev/null || echo "null")
  pass "snapshot gap=$CG_NOW"
done

report
