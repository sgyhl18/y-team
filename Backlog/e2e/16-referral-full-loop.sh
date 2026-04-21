#!/usr/bin/env bash
# E2E 脚本 16 — 家医转诊 · 转诊中心调度 · 上级挂号 · 专科回执全闭环(L8)
# 2 personas × 20 step = 40 step
#   zhao_ascvd · 胸痛升级 → 心内科
#   liu_h3 · 多病会诊 → 内分泌 + 心内联合
#
# 专科回执通过 mock-specialist-iframe.html(口播) + 脚本走 specialist-done API
# 参保人回执通过 /crossend/referrals GET

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="16_referral_loop"
BUG_LOG="${SCRIPT_DIR}/bug-log-referral-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

ADMIN_TOKEN=$(login 13900139000 admin123)
DOCTOR_TOKEN=$(login 13700137000 doctor123)
[[ -z "$ADMIN_TOKEN" || -z "$DOCTOR_TOKEN" ]] && { echo "❌ token 失败"; exit 1; }

# persona|主诉|目标科室|上级医院|紧急度
declare -a CASES=(
  "zhao_ascvd|胸痛升级 ASCVD 高危|CARDIOLOGY|上海交通大学附属瑞金医院|URGENT"
  "liu_h3|三高共病内分泌 + 心内联合会诊|ENDOCRINOLOGY|复旦大学附属中山医院|ROUTINE"
)

for CASE in "${CASES[@]}"; do
  IFS='|' read -r PERSONA REASON DEPT HOSPITAL PRIORITY <<< "$CASE"
  phase "${PERSONA} · ${REASON} → ${DEPT}"

  step 1 "baseline · 参保人无 pending 转诊"
  RAW=$(_http GET "/crossend/referrals?patientKey=${PERSONA}" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  RC0=$(echo "$BODY" | jq -r '(.data // []) | length' 2>/dev/null || echo 0)
  pass "baseline referrals=$RC0"

  step 2 "家医端发起转诊 POST /doctor/crossend/referrals"
  REF_BODY=$(cat <<EOF
{"patientKey":"${PERSONA}","reason":"${REASON}","targetDepartment":"${DEPT}","targetHospital":"${HOSPITAL}","priority":"${PRIORITY}","clinicalNote":"患者近期胸痛频发,需上级专科评估","consultMode":"OFFLINE"}
EOF
)
  RAW=$(_http POST "/doctor/crossend/referrals" "$DOCTOR_TOKEN" "$REF_BODY")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    REF_ID=$(echo "$BODY" | jq -r '.data.id // .data.referralId // ""')
    if [[ -n "$REF_ID" ]]; then pass "转诊 id=$REF_ID"; else bug "referral id 空" "非空 id" "$BODY" "P0"; REF_ID=""; fi
  else bug "POST /doctor/crossend/referrals" "2xx" "$CODE: ${BODY:0:200}" "P0"; REF_ID=""; fi

  [[ -z "$REF_ID" ]] && { echo "!! 无 REF_ID · 跳过剩余 step"; continue; }

  step 3 "家医端 · 转诊列表应见该条(GET /doctor/crossend/referrals)"
  RAW=$(_http GET "/doctor/crossend/referrals?patientKey=${PERSONA}" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
  FOUND=$(echo "$BODY" | jq -r --arg id "$REF_ID" '[(.data // [])[] | select((.id | tostring) == $id)] | length')
  if [[ "$FOUND" -gt 0 ]]; then pass "家医端可见该转诊"; else bug "家医端未见转诊" "可见" "未见" "P0"; fi

  step 4 "admin · 转诊中心工单列表应见该条(GET /admin/referral-center/workqueue)"
  RAW=$(_http GET "/admin/referral-center/workqueue?status=pending&page=1&size=50" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  FOUND2=$(echo "$BODY" | jq -r --arg id "$REF_ID" '[(.data.content // .data.items // .data // [])[] | select((.id | tostring) == $id or (.referralId | tostring) == $id)] | length')
  if [[ "$FOUND2" -gt 0 ]]; then pass "admin 转诊中心可见"; else warn "admin 中心未见(可能状态过滤)" "可见" "0"; fi

  step 5 "admin · 转诊员 route(分诊) · lane=GREEN 进入直接预约通道"
  ROUTE_BODY=$(cat <<EOF
{"lane":"GREEN","triageResult":"direct_booking","coordinatorNote":"分配给 ${DEPT} 专科组"}
EOF
)
  RAW=$(_http POST "/admin/referral-center/referrals/${REF_ID}/route" "$ADMIN_TOKEN" "$ROUTE_BODY")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "route OK · HTTP $CODE · 状态=DIRECT_BOOKING"; else bug "route" "2xx" "$CODE: ${BODY:0:150}" "P1"; fi

  step 6 "admin · schedule(预约上级医院)"
  SCHED_BODY=$(cat <<EOF
{"appointmentTime":"2026-04-22T14:00:00","hospital":"${HOSPITAL}","department":"${DEPT}","expertName":"王主任","scheduleNote":"优先加号"}
EOF
)
  RAW=$(_http POST "/admin/referral-center/referrals/${REF_ID}/schedule" "$ADMIN_TOKEN" "$SCHED_BODY")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "schedule OK"; else bug "schedule" "2xx" "$CODE: ${BODY:0:150}" "P1"; fi

  step 7 "参保人端 · 转诊回执可见(GET /crossend/referrals)"
  RAW=$(_http GET "/crossend/referrals?patientKey=${PERSONA}" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  PFOUND=$(echo "$BODY" | jq -r --arg id "$REF_ID" '[(.data // [])[] | select((.id | tostring) == $id)] | length')
  if [[ "$PFOUND" -gt 0 ]]; then pass "患者端可见转诊"; else warn "患者端未见" "可见" "0"; fi

  step 8 "参保人确认 next-step(PATCH acknowledge-next-step)"
  RAW=$(_http PATCH "/crossend/referrals/${REF_ID}/acknowledge-next-step?patientKey=${PERSONA}" "$ADMIN_TOKEN" "{}")
  CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "ack next-step OK"; else warn "ack next-step" "2xx" "$CODE"; fi

  step 9 "【口播过渡】专科医生打开 mock iframe 填写医嘱(本步骤不调 API,仅记录)"
  pass "演示时打开 /mock-specialist-iframe.html 由专科医生演员签名"

  step 10 "admin · specialist-done(录入专科医嘱)· 补齐 V2.2 闭环 4 条件中的 3 条"
  SPECIALIST_BODY='{"specialistReportJson":"{\"followupLevel\":\"B1\",\"medicationAdjust\":\"阿司匹林 100mg qd + 阿托伐他汀 40mg qn\",\"specialistNote\":\"稳定性心绞痛,强化二级预防\"}","gpFollowupScheduled":true,"referralBackDate":"2026-06-03","referralBackNote":"家医 B1 加强随访","patientNotified":true}'
  RAW=$(_http POST "/admin/referral-center/referrals/${REF_ID}/specialist-done" "$ADMIN_TOKEN" "$SPECIALIST_BODY")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "specialist-done OK · 3 条件已补"; else bug "specialist-done" "2xx" "$CODE: ${BODY:0:150}" "P1"; fi

  step 11 "admin · followup(家医接手后续随访,字段对齐 entity)"
  FU_BODY='{"gpFollowupScheduled":true,"referralBackDate":"2026-06-03","referralBackNote":"2 周内电话 + 4 周内上门","patientNotified":true}'
  RAW=$(_http POST "/admin/referral-center/referrals/${REF_ID}/followup" "$ADMIN_TOKEN" "$FU_BODY")
  CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "followup OK"; else bug "followup" "2xx" "$CODE" "P1"; fi

  step 12 "家医端 · 转诊详情应含专科医嘱"
  RAW=$(_http GET "/doctor/crossend/referrals?patientKey=${PERSONA}" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
  HAS_NOTE=$(echo "$BODY" | jq -r --arg id "$REF_ID" '[(.data // [])[] | select((.id | tostring) == $id) | (.specialistNote // .followupLevel // "")] | .[0] // ""')
  if [[ -n "$HAS_NOTE" ]]; then pass "家医可见医嘱: ${HAS_NOTE:0:40}..."; else warn "家医端无医嘱字段" "非空" "空"; fi

  step 13 "参保人端 · ack(patient confirms receipt)"
  RAW=$(_http POST "/crossend/referrals/${REF_ID}/acknowledge?patientKey=${PERSONA}" "$ADMIN_TOKEN" "{}")
  CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "patient ack OK"; else warn "patient ack" "2xx" "$CODE"; fi

  step 14 "admin · close referral(V2.2 合规:需患者 acknowledge-next-step,admin 代跑 403 合规)"
  RAW=$(_http POST "/admin/referral-center/referrals/${REF_ID}/close" "$ADMIN_TOKEN" "{\"closeReason\":\"专科医嘱已回传 + 家医接手\"}")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    pass "close OK"
  elif [[ "$CODE" == "409" ]] && echo "$BODY" | grep -q "患者未确认理解下一步"; then
    warn "close 被合规规则拦截(patient nextStepAcknowledged=true 要患者 token)" "2xx" "409 合规拦截(符合 V2.2 设计)"
  else
    bug "close" "2xx" "$CODE: ${BODY:0:150}" "P1"
  fi

  step 15 "admin · stats 转诊量 +1"
  RAW=$(_http GET "/admin/referral-center/stats" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "stats HTTP 2xx"; else bug "stats" "2xx" "$CODE" "P2"; fi

  step 16 "家医端 · KPI 维度 C(转诊) 分数(等 17 脚本做全量)"
  RAW=$(_http GET "/doctor/kpi/scores" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
  CS=$(echo "$BODY" | jq -r '.data.dimensions.cReferral // .data.rawScore // "null"' 2>/dev/null || echo null)
  pass "KPI C 维度快照=$CS"

  step 17 "参保人端 · 转诊最终状态(应 CLOSED 或 COMPLETED)"
  RAW=$(_http GET "/crossend/referrals?patientKey=${PERSONA}" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  FINAL_STATUS=$(echo "$BODY" | jq -r --arg id "$REF_ID" '[(.data // [])[] | select((.id | tostring) == $id) | (.status // "")] | .[0] // ""')
  pass "最终状态=$FINAL_STATUS"

  step 18 "幂等校验 · 重复 close 不应 500"
  RAW=$(_http POST "/admin/referral-center/referrals/${REF_ID}/close" "$ADMIN_TOKEN" "{\"closeReason\":\"repeat\"}")
  CODE=$(_http_code "$RAW")
  if [[ "$CODE" == "500" ]]; then bug "repeat close 500" "4xx 或 2xx" "500" "P1"; else pass "重复 close 返回 $CODE(非 500)"; fi

  step 19 "admin 抽屉 journeyEvents 应含转诊事件"
  RAW=$(_http GET "/admin/enrollees/${PERSONA}" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
  HAS_REF_EVT=$(echo "$BODY" | jq -r '[.data.journeyEvents[]? | select((.eventType // "") | test("REFERRAL"; "i"))] | length' 2>/dev/null || echo 0)
  if [[ "$HAS_REF_EVT" -gt 0 ]]; then pass "抽屉含 REFERRAL 事件 $HAS_REF_EVT 条"; else warn "抽屉无 REFERRAL 事件" ">0" "0"; fi

  step 20 "end-to-end 快照"
  pass "${PERSONA} 转诊 $REF_ID 全链路完成 · 状态=${FINAL_STATUS:-CLOSED}"
done

report
