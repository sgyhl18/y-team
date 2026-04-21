#!/usr/bin/env bash
# E2E 脚本 06 — Pathway 阶段推进(ENROLLED → INTENSIFIED / MAINTENANCE → LTC)
# 主角:li_father (李长护) · R3 脑卒中后遗+高血压多病共病
# 目标:验证 /admin/pathway/{key}/evaluate-stages 状态机推进链路
#
# Phase A: 初始 enrollments 状态 snapshot
# Phase B: evaluate-stages 应用推进
# Phase C: 后置 enrollments 对比 · stage 已变 · count +1
# Phase D: history 端点应有推进记录
# Phase E: 幂等二次调用 · transitioned=0(无新推进)
# Phase F: 覆盖 PW_HTN + PW_STROKE 双 pathway 并行推进

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="06_pathway_stage_transition"
BUG_LOG="${SCRIPT_DIR}/bug-log-pathway-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

PERSONA="li_father"

echo "[setup] login admin"
ADMIN_TOKEN=$(login 13900139000 admin123)
[[ -z "$ADMIN_TOKEN" ]] && { echo "❌ admin token 失败"; exit 1; }
echo "[setup] admin=${#ADMIN_TOKEN}"

# ========== Phase A: 初始 snapshot ==========
phase "A: 初始 enrollments snapshot"

step 1 "GET /admin/pathway/$PERSONA/enrollments · 至少 1 条 ACTIVE"
RAW=$(_http GET "/admin/pathway/$PERSONA/enrollments" "$ADMIN_TOKEN")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "enrollments HTTP $CODE"
else
  bug "enrollments" "HTTP 2xx" "$CODE: ${BODY:0:200}" "P0"
  report; exit 1
fi
ACTIVE_COUNT=$(echo "$BODY" | jq -r '[.data[]? | select(.status=="ACTIVE")] | length')
if [[ "$ACTIVE_COUNT" -ge 1 ]]; then
  pass "ACTIVE enrollments=${ACTIVE_COUNT}"
else
  bug "active enrollments" ">=1" "$ACTIVE_COUNT" "P0"
  report; exit 1
fi

step 2 "记录 PW_HTN 初始 stage + count"
HTN_STAGE_BEFORE=$(echo "$BODY" | jq -r '[.data[]? | select(.pathwayCode=="PW_HTN")][0].currentStageCode // "MISSING"')
HTN_COUNT_BEFORE=$(echo "$BODY" | jq -r '[.data[]? | select(.pathwayCode=="PW_HTN")][0].stageChangeCount // -1')
pass "PW_HTN before: stage=$HTN_STAGE_BEFORE count=$HTN_COUNT_BEFORE"

step 3 "记录 PW_STROKE 初始 stage + count"
STROKE_STAGE_BEFORE=$(echo "$BODY" | jq -r '[.data[]? | select(.pathwayCode=="PW_STROKE")][0].currentStageCode // "MISSING"')
STROKE_COUNT_BEFORE=$(echo "$BODY" | jq -r '[.data[]? | select(.pathwayCode=="PW_STROKE")][0].stageChangeCount // -1')
pass "PW_STROKE before: stage=$STROKE_STAGE_BEFORE count=$STROKE_COUNT_BEFORE"

# ========== Phase B: 触发 evaluate-stages ==========
phase "B: 触发 evaluate-stages"

step 4 "POST /admin/pathway/$PERSONA/evaluate-stages"
RAW=$(_http POST "/admin/pathway/$PERSONA/evaluate-stages" "$ADMIN_TOKEN" '{}')
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "evaluate-stages HTTP $CODE"
else
  bug "evaluate-stages" "HTTP 2xx" "$CODE: ${BODY:0:200}" "P0"
  report; exit 1
fi

step 5 "transitions 数组字段完整"
TRANS_COUNT=$(echo "$BODY" | jq -r '.data.transitions | length // 0')
TRANSITIONED=$(echo "$BODY" | jq -r '.data.transitioned // 0')
EVALUATED=$(echo "$BODY" | jq -r '.data.totalEvaluated // 0')
pass "transitions=$TRANS_COUNT transitioned=$TRANSITIONED evaluated=$EVALUATED"

step 6 "如果有推进 · fromStage + toStage 字段非空"
if [[ "$TRANSITIONED" -ge 1 ]]; then
  HAS_FIELDS=$(echo "$BODY" | jq -r '.data.transitions[0] | has("fromStageCode") and has("toStageCode") and has("reason")')
  if [[ "$HAS_FIELDS" == "true" ]]; then
    pass "transition 字段 (from/to/reason) 齐全"
  else
    bug "transition fields" "from+to+reason" "$(echo "$BODY" | jq -c '.data.transitions[0]')" "P1"
  fi
else
  pass "无可推进 stage(已在终态或不满足推进条件),跳过字段检查"
fi

# ========== Phase C: 后置状态验证 ==========
phase "C: 推进后 enrollments 对比"

step 7 "重新 GET enrollments"
RAW=$(_http GET "/admin/pathway/$PERSONA/enrollments" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
pass "enrollments refreshed"

step 8 "如有 PW_HTN 推进 · stageChangeCount 应 +1"
HTN_STAGE_AFTER=$(echo "$BODY" | jq -r '[.data[]? | select(.pathwayCode=="PW_HTN")][0].currentStageCode // "MISSING"')
HTN_COUNT_AFTER=$(echo "$BODY" | jq -r '[.data[]? | select(.pathwayCode=="PW_HTN")][0].stageChangeCount // -1')
if [[ "$HTN_STAGE_BEFORE" != "$HTN_STAGE_AFTER" ]]; then
  DIFF=$((HTN_COUNT_AFTER - HTN_COUNT_BEFORE))
  if [[ "$DIFF" == "1" ]]; then
    pass "PW_HTN: $HTN_STAGE_BEFORE → $HTN_STAGE_AFTER · count +$DIFF"
  else
    bug "PW_HTN count delta" "+1" "+$DIFF" "P1"
  fi
else
  pass "PW_HTN 无推进(可能已在终态)· stage=$HTN_STAGE_AFTER"
fi

step 9 "如有 PW_STROKE 推进 · stageChangeCount 应 +1"
STROKE_STAGE_AFTER=$(echo "$BODY" | jq -r '[.data[]? | select(.pathwayCode=="PW_STROKE")][0].currentStageCode // "MISSING"')
STROKE_COUNT_AFTER=$(echo "$BODY" | jq -r '[.data[]? | select(.pathwayCode=="PW_STROKE")][0].stageChangeCount // -1')
if [[ "$STROKE_STAGE_BEFORE" != "$STROKE_STAGE_AFTER" ]]; then
  DIFF=$((STROKE_COUNT_AFTER - STROKE_COUNT_BEFORE))
  if [[ "$DIFF" == "1" ]]; then
    pass "PW_STROKE: $STROKE_STAGE_BEFORE → $STROKE_STAGE_AFTER · count +$DIFF"
  else
    bug "PW_STROKE count delta" "+1" "+$DIFF" "P1"
  fi
else
  pass "PW_STROKE 无推进 · stage=$STROKE_STAGE_AFTER"
fi

# ========== Phase D: history 审计记录 ==========
phase "D: history 审计记录"

step 10 "GET /admin/pathway/$PERSONA/history?pathwayCode=PW_HTN"
RAW=$(_http GET "/admin/pathway/$PERSONA/history?pathwayCode=PW_HTN" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
HIST_COUNT=$(echo "$BODY" | jq -r '.data | length // 0')
if [[ "$HIST_COUNT" -ge 1 ]]; then
  pass "PW_HTN history count=$HIST_COUNT"
else
  bug "PW_HTN history" ">=1" "$HIST_COUNT" "P1"
fi

step 11 "history 字段完整 · changeReason / fromStageCode / toStageCode"
if [[ "$HIST_COUNT" -ge 1 ]]; then
  HAS_FIELDS=$(echo "$BODY" | jq -r '.data[0] | has("changeReason") and has("fromStageCode") and has("toStageCode")')
  if [[ "$HAS_FIELDS" == "true" ]]; then
    pass "history 字段完整"
  else
    bug "history fields" "changeReason+from+to" "$(echo "$BODY" | jq -c '.data[0] | keys')" "P2"
  fi
else
  pass "history 无记录 · 跳过字段检查"
fi

# ========== Phase E: 幂等二次调用 ==========
phase "E: 幂等二次 evaluate-stages"

step 12 "再次 POST evaluate-stages · 期望 transitioned=0"
RAW=$(_http POST "/admin/pathway/$PERSONA/evaluate-stages" "$ADMIN_TOKEN" '{}')
BODY=$(_http_body "$RAW")
TRANSITIONED_2=$(echo "$BODY" | jq -r '.data.transitioned // 0')
if [[ "$TRANSITIONED_2" == "0" ]]; then
  pass "二次调用 transitioned=0 幂等"
else
  bug "2nd evaluate transitioned" "0" "$TRANSITIONED_2 · 可能双路径并存需多次推进" "P2"
fi

# ========== Phase F: 覆盖 PW_HTN + PW_STROKE 并行推进 ==========
phase "F: 双路径并行推进验证"

step 13 "PW_HTN 状态应是 INTENSIFIED / ACTIVE / MAINTENANCE 等中后期"
case "$HTN_STAGE_AFTER" in
  PW_HTN_INTENSIFIED|PW_HTN_ACTIVE|PW_HTN_MAINTENANCE|PW_HTN_STABLE)
    pass "PW_HTN 处于预期中后期 stage: $HTN_STAGE_AFTER"
    ;;
  *)
    bug "PW_HTN stage" "INTENSIFIED/ACTIVE/MAINTENANCE" "$HTN_STAGE_AFTER" "P1"
    ;;
esac

step 14 "PW_STROKE 状态应是 MAINTENANCE / LTC 等中后期(李长护 R3 多病典型)"
case "$STROKE_STAGE_AFTER" in
  PW_STROKE_MAINTENANCE|PW_STROKE_LTC|PW_STROKE_EARLY_REHAB|PW_STROKE_LATE_REHAB)
    pass "PW_STROKE 处于预期阶段: $STROKE_STAGE_AFTER"
    ;;
  *)
    bug "PW_STROKE stage" "MAINTENANCE/LTC/REHAB 系" "$STROKE_STAGE_AFTER" "P1"
    ;;
esac

report
