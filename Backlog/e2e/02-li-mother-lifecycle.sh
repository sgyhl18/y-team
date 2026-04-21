#!/usr/bin/env bash
# E2E 脚本 02 — 王大妈（li_mother）生命周期
# R2 慢病稳定 + 2型糖尿病 + 高血压，25 步跨 3 端（无长护线）
# Phase A (1-5): 基线打分与分层
# Phase B (6-10): 家医 HbA1c 检查闭环
# Phase C (11-14): 参保人感知
# Phase D (15-18): 专科复诊 + 化验回传
# Phase E (19-22): 保障产品推荐 + 购险
# Phase F (23-25): KPI 回收 + CareGap 终态

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="02_li_mother"
BUG_LOG="${SCRIPT_DIR}/bug-log-li-mother-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

PERSONA="li_mother"

echo "[setup] login admin / doctor / enrollee"
ADMIN_TOKEN=$(login 13900139000 admin123)
DOCTOR_TOKEN=$(login 13700137000 doctor123)
ENROLLEE_TOKEN=$(login 13800138000 demo123)

[[ -z "$ADMIN_TOKEN" || -z "$DOCTOR_TOKEN" ]] && { echo "❌ token 失败"; report; exit 1; }
echo "[setup] admin=${#ADMIN_TOKEN} doctor=${#DOCTOR_TOKEN} enrollee=${#ENROLLEE_TOKEN}"

# ========== Phase A: 基线打分与分层 ==========
phase "A: 基线打分与分层"

step 1 "触发全引擎 pipeline"
post_action "/admin/pipeline/${PERSONA}/run-full" "$ADMIN_TOKEN" '{}' > /dev/null

step 2 "riskLevel 应为 R2（软断言：后端字段未填充时记 WARN 不记 FAIL）"
EXPECTED_R=$(jq -r '.li_mother.stratification.rTier' "$LEDGER")
assert_get_soft "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN" '.data.riskLevel' "$EXPECTED_R"

step 3 "populationLayer 应为 L2"
EXPECTED_LAYER=$(jq -r '.li_mother.stratification.mainLayer' "$LEDGER")
post_action "/admin/hgi/${PERSONA}/recalculate" "$ADMIN_TOKEN" '{}' > /dev/null
assert_get "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN" '.data.populationLayer' "$EXPECTED_LAYER"

step 4 "CareGap 必含 DM_HBA1C_Q3 + DM_LDL_CTRL + HTN_BP_MEAS_Q3"
RAW=$(_http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ ! "$CODE" =~ ^2 ]]; then
  bug "POST caregap evaluate" "HTTP 2xx" "HTTP ${CODE}: ${BODY:0:200}" "P0"
else
  GAP_CODES=$(echo "$BODY" | jq -r '.data.eligible_gaps[].gapCode // .data[].gapCode' 2>/dev/null | tr '\n' ',' | sed 's/,$//')
  for EXPECTED in "DM_HBA1C_Q3" "DM_LDL_CTRL" "HTN_BP_MEAS_Q3"; do
    if echo ",${GAP_CODES}," | grep -qF ",${EXPECTED},"; then
      pass "caregap contains ${EXPECTED}"
    else
      bug "caregap must_contain ${EXPECTED}" "$EXPECTED" "实际=${GAP_CODES:0:200}" "P1"
    fi
  done
  # persona 匹配性：王大妈是 DM+HTN，不应出现 CANCER / DIALYSIS
  for MUST_NOT in "CANCER" "DIALYSIS" "ASTHMA"; do
    if echo ",${GAP_CODES}," | grep -qF ",${MUST_NOT}"; then
      bug "caregap persona mismatch" "不应出现 ${MUST_NOT}（王大妈非癌/透析/哮喘）" "${GAP_CODES:0:200}" "P0"
      break
    fi
  done
fi

step 5 "Pathway 必含 PW_DM + PW_HTN"
post_action "/admin/pathway/${PERSONA}/assign" "$ADMIN_TOKEN" '{}' > /dev/null
RAW=$(_http GET "/admin/pathway/${PERSONA}/enrollments" "$ADMIN_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  PATH_CODES=$(echo "$BODY" | jq -r '.data[].pathwayCode // empty' 2>/dev/null | tr '\n' ',' | sed 's/,$//')
  for EXP in "PW_DM" "PW_HTN"; do
    if echo ",${PATH_CODES}," | grep -qF ",${EXP}"; then
      pass "pathway contains ${EXP}"
    else
      bug "pathway must_contain ${EXP}" "$EXP" "实际=${PATH_CODES:-<空>}" "P1"
    fi
  done
else
  bug "GET pathway/enrollments" "HTTP 2xx" "HTTP ${CODE}: ${BODY:0:200}" "$(severity_for_http "$CODE")"
fi

# ========== Phase B: 家医 HbA1c 检查闭环 ==========
phase "B: 家医 HbA1c 检查闭环"

step 6 "家医 care-gaps 列表（应含王大妈）"
assert_get_contains "/doctor/care-gaps" "$DOCTOR_TOKEN" "${PERSONA}"

step 7 "家医下 HbA1c 检查医嘱（followup dispatch）"
DISP_BODY='{"patientKey":"'$PERSONA'","visitType":"phone","templateName":"DM_HBA1C_Q3","deadline":"2026-05-15","pushToPatient":true,"note":"糖化血红蛋白季度检查"}'
post_action "/doctor/crossend/followup/dispatch" "$DOCTOR_TOKEN" "$DISP_BODY" > /dev/null

step 8 "家医 tasks/priority 应出现 HbA1c 任务"
assert_get_contains "/doctor/tasks/priority" "$DOCTOR_TOKEN" "HbA1c"

step 9 "家医 tasks/stats 应有数据"
RAW=$(_http GET "/doctor/tasks/stats" "$DOCTOR_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "doctor tasks stats HTTP ${CODE}"
else
  bug "GET /doctor/tasks/stats" "HTTP 2xx" "HTTP ${CODE}: ${BODY:0:200}" "$(severity_for_http "$CODE")"
fi

step 10 "家医 care-gaps 列表应包含 DM 类 gap"
RAW=$(_http GET "/doctor/care-gaps" "$DOCTOR_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  if echo "$BODY" | grep -qiE "HBA1C|DM_|糖尿病"; then
    pass "doctor care-gaps contains DM"
  else
    bug "doctor care-gaps DM" "含 HbA1c/DM/糖尿病" "${BODY:0:200}" "P1"
  fi
fi

# ========== Phase C: 参保人感知 ==========
phase "C: 参保人感知"

step 11 "参保人 score-explain totalScore 应为有效数字"
RAW=$(_http GET "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  TOTAL=$(echo "$BODY" | jq -r '.data.totalScore // 0' 2>/dev/null)
  if [[ "$TOTAL" =~ ^[0-9]+$ ]] && [[ "$TOTAL" -gt 0 ]]; then
    pass "totalScore=${TOTAL}"
  else
    bug "totalScore" "非零整数" "${TOTAL}" "P1"
  fi
fi

step 12 "参保人 overview 接口可查"
RAW=$(_http GET "/health/${PERSONA}/overview" "$ADMIN_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "/health/${PERSONA}/overview HTTP ${CODE}"
else
  bug "GET /health/${PERSONA}/overview" "HTTP 2xx" "HTTP ${CODE}: ${BODY:0:200}" "$(severity_for_http "$CODE")"
fi

step 13 "参保人 guarantee（保障 Tab P 分）可查"
RAW=$(_http GET "/health/${PERSONA}/guarantee" "$ADMIN_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "/health/${PERSONA}/guarantee HTTP ${CODE}"
else
  bug "GET /health/${PERSONA}/guarantee" "HTTP 2xx" "HTTP ${CODE}: ${BODY:0:200}" "$(severity_for_http "$CODE")"
fi

step 14 "参保人 health/{key}/radar（H 分雷达图）"
RAW=$(_http GET "/health/${PERSONA}/radar" "$ADMIN_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "/health/${PERSONA}/radar HTTP ${CODE}"
else
  bug "GET /health/${PERSONA}/radar" "HTTP 2xx" "HTTP ${CODE}: ${BODY:0:200}" "$(severity_for_http "$CODE")"
fi

# ========== Phase D: 专科复诊 + 化验回传 ==========
phase "D: 专科复诊 + 化验回传"

step 15 "家医发起内分泌转诊"
REF_BODY='{"patientKey":"'$PERSONA'","mode":"referral","targetDepartment":"内分泌科","reason":"HbA1c 控制评估","urgency":"normal","urgencyLevel":"ROUTINE","consultMode":"OFFLINE"}'
REF_RAW=$(_http POST "/doctor/crossend/referrals" "$DOCTOR_TOKEN" "$REF_BODY")
REF_CODE=$(_http_code "$REF_RAW"); REF_BODY_RESP=$(_http_body "$REF_RAW")
REFERRAL_ID=""
if [[ "$REF_CODE" =~ ^2 ]]; then
  REFERRAL_ID=$(echo "$REF_BODY_RESP" | jq -r '.data.id // .data.referralId // empty' 2>/dev/null)
  [[ -n "$REFERRAL_ID" && "$REFERRAL_ID" != "null" ]] && pass "referral id=${REFERRAL_ID}" || bug "referral id" "非空" "${REF_BODY_RESP:0:200}" "P0"
else
  bug "POST referrals" "HTTP 2xx" "HTTP ${REF_CODE}: ${REF_BODY_RESP:0:200}" "$(severity_for_http "$REF_CODE")"
fi

step 16 "admin 转诊 workqueue 含转诊"
[[ -n "$REFERRAL_ID" ]] && assert_get_contains "/admin/referral-center/workqueue" "$ADMIN_TOKEN" "\"id\":${REFERRAL_ID},"

step 17 "管理员 route + schedule 转诊（lane=GREEN + 正确字段名）"
if [[ -n "$REFERRAL_ID" ]]; then
  post_action "/admin/referral-center/referrals/${REFERRAL_ID}/route" "$ADMIN_TOKEN" '{"lane":"GREEN","targetServiceId":1,"coordinatorId":1}' > /dev/null
  post_action "/admin/referral-center/referrals/${REFERRAL_ID}/schedule" "$ADMIN_TOKEN" '{"appointmentTime":"2026-04-25T09:00:00","appointmentLocation":"上海市第六人民医院","assignedSpecialistName":"陈医生"}' > /dev/null
fi

step 18 "化验结果回传（specialist-done + followup）"
if [[ -n "$REFERRAL_ID" ]]; then
  post_action "/admin/referral-center/referrals/${REFERRAL_ID}/specialist-done" "$ADMIN_TOKEN" '{"specialistReportJson":"{\"diagnosis\":\"2型糖尿病\",\"hba1c\":6.8}","gpFollowupScheduled":true}' > /dev/null
  post_action "/admin/referral-center/referrals/${REFERRAL_ID}/followup" "$ADMIN_TOKEN" '{"gpFollowupScheduled":true,"referralBackNote":"HbA1c 已达标，转回社区管理"}' > /dev/null
fi

# ========== Phase E: 保障产品推荐 + 购险 ==========
phase "E: 保障产品推荐 + 购险"

step 19 "保障推荐（险种规则待产品/精算团队定义，软断言）"
RAW=$(_http GET "/health/${PERSONA}/insurance-recommendations" "$ADMIN_TOKEN")
CODE=$(_http_code "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  warn "insurance-rec content" "险种推荐规则待产品团队定义后接入" "HTTP ${CODE} OK（placeholder 设计如此）"
else
  bug "GET /health/${PERSONA}/insurance-recommendations" "HTTP 2xx" "HTTP ${CODE}" "$(severity_for_http "$CODE")"
fi

step 20 "admin 保障 overview (路径 /overview/{key}，非 /admin/overview)"
assert_get_contains "/overview/${PERSONA}" "$ADMIN_TOKEN" "${PERSONA}"

step 21 "admin guarantee 页面 (路径 /guarantee/{key})"
assert_get_contains "/guarantee/${PERSONA}" "$ADMIN_TOKEN" "${PERSONA}"

step 22 "参保人端购险（险种购买端点待实现，跳过）"
warn "purchase insurance" "购险端点待实现（险种规则由产品团队定义）" "SKIP"

# ========== Phase F: KPI 回收 + CareGap 终态 ==========
phase "F: KPI 回收 + CareGap 终态"

step 23 "家医 KPI scores"
RAW=$(_http GET "/doctor/kpi/scores" "$DOCTOR_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "doctor KPI HTTP ${CODE}"
else
  bug "GET /doctor/kpi/scores" "HTTP 2xx" "HTTP ${CODE}: ${BODY:0:200}" "$(severity_for_http "$CODE")"
fi

step 24 "CareGap 终态分布 — DM/HTN gap 的 status"
RAW=$(_http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  SUMMARY=$(echo "$BODY" | jq -r '[.data.eligible_gaps[]? | select(.gapCode|test("DM_|HTN_")) | .status] | group_by(.) | map({(.[0]): length}) | add' 2>/dev/null)
  pass "DM/HTN gap 终态: ${SUMMARY:-<空>}"
  # 至少应该有一个 CLOSED（因为走了 Phase D 化验回传闭环）
  CLOSED=$(echo "$BODY" | jq -r '[.data.eligible_gaps[]? | select(.gapCode|test("HBA1C")) | select(.status=="CLOSED")] | length' 2>/dev/null)
  if [[ "$CLOSED" -ge 1 ]]; then
    pass "HBA1C gap CLOSED count=${CLOSED}"
  else
    bug "HBA1C gap auto-close" "至少一个 CLOSED" "CLOSED=${CLOSED:-0}" "P1"
  fi
fi

step 25 "snapshot 完整性"
RAW=$(_http GET "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  MISSING=""
  for FIELD in "riskLevel" "totalScore" "populationLayer" "pBreakdown"; do
    V=$(echo "$BODY" | jq -r ".data.${FIELD}" 2>/dev/null)
    [[ "$V" == "null" || -z "$V" ]] && MISSING="${MISSING}${FIELD},"
  done
  if [[ -z "$MISSING" ]]; then
    pass "snapshot 4 核心字段齐全"
  else
    bug "snapshot 完整性" "全非 null" "缺失=${MISSING%,}" "P1"
  fi
fi

report
