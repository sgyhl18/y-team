#!/usr/bin/env bash
# E2E 脚本 05 — Workflow/Plan/Bundle/Step 综合管理计划全生命周期
# 主角:li_mother (王双控) · DM+HTN 双病典型 Plan B 触发场景
# 验证链路:orchestrate → Plan 创建 → Bundle 附着 → Step 完成 → Plan close 级联
#
# Phase A: 前置清理 + 首次 orchestrate(冷启动)
# Phase B: Plan 断言(CHRONIC_DUAL_CONTROL_PLAN · ACTIVE · ASSESSMENT 阶段)
# Phase C: Bundle 附着 + stepSummary 断言
# Phase D: Step complete 链路(至少一 step TODO→DONE,progressPct 提升)
# Phase E: 二次 orchestrate 幂等(不复制 Plan/Bundle)
# Phase F: Plan close 级联验证(B 方案:child bundles → CANCELLED · TODO steps → SKIPPED)

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="05_workflow_plan_bundle"
BUG_LOG="${SCRIPT_DIR}/bug-log-workflow-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

PERSONA="li_mother"

echo "[setup] login admin"
ADMIN_TOKEN=$(login 13900139000 admin123)
[[ -z "$ADMIN_TOKEN" ]] && { echo "❌ admin token 失败"; exit 1; }
echo "[setup] admin=${#ADMIN_TOKEN}"

# ========== Phase A: 触发 orchestrate ==========
phase "A: 触发 orchestrate(王双控双病)"

step 1 "POST /admin/workflow/orchestrate 返回 HTTP 200"
RAW=$(_http POST "/admin/workflow/orchestrate" "$ADMIN_TOKEN" "{\"personaKey\":\"$PERSONA\"}")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "orchestrate HTTP $CODE"
else
  bug "orchestrate" "HTTP 2xx" "$CODE: ${BODY:0:200}" "P0"
  report; exit 1
fi
EXEC_ID=$(echo "$BODY" | jq -r '.data.executionId')
SIGNALS_COUNT=$(echo "$BODY" | jq -r '.data.signalsTriggered | length')
PROPOSED=$(echo "$BODY" | jq -r '.data.proposedBundles | length')
echo "    executionId=${EXEC_ID:0:20}... signals=${SIGNALS_COUNT} proposed=${PROPOSED}"

step 2 "signalsTriggered 应含 DM_UNCONTROLLED 或 HTN_UNCONTROLLED"
if echo "$BODY" | jq -e '.data.signalsTriggered | any(. == "DM_UNCONTROLLED" or . == "HTN_UNCONTROLLED")' > /dev/null; then
  pass "触发了双病信号"
else
  bug "signals" "DM_UNCONTROLLED 或 HTN_UNCONTROLLED" "$(echo "$BODY" | jq -c '.data.signalsTriggered')" "P0"
fi

step 3 "planDecisions 至少 1 条"
DEC_COUNT=$(echo "$BODY" | jq -r '.data.planDecisions | length')
if [[ "$DEC_COUNT" -ge 1 ]]; then
  pass "planDecisions=${DEC_COUNT}"
else
  bug "planDecisions" ">=1" "$DEC_COUNT" "P0"
fi

# ========== Phase B: Plan 断言 ==========
phase "B: Plan 存在 + 状态 ACTIVE"

step 4 "GET /admin/workflow/plans?personaKey=li_mother 返回 plans"
RAW=$(_http GET "/admin/workflow/plans?personaKey=$PERSONA" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
ACTIVE_PLAN_ID=$(echo "$BODY" | jq -r '[.data.content[]? | select(.status=="ACTIVE")][0].planId // empty')
if [[ -n "$ACTIVE_PLAN_ID" ]]; then
  pass "ACTIVE Plan planId=${ACTIVE_PLAN_ID}"
else
  bug "active plan" "存在 ACTIVE" "$(echo "$BODY" | jq -c '.data.content | map({planId,status})')" "P0"
  report; exit 1
fi

step 5 "Plan planCode 应为 CHRONIC_DUAL_CONTROL_PLAN(双病双控)"
PLAN_CODE=$(echo "$BODY" | jq -r "[.data.content[]? | select(.planId==$ACTIVE_PLAN_ID)][0].planCode")
if [[ "$PLAN_CODE" == "CHRONIC_DUAL_CONTROL_PLAN" ]]; then
  pass "planCode=$PLAN_CODE"
else
  bug "planCode" "CHRONIC_DUAL_CONTROL_PLAN" "$PLAN_CODE" "P1"
fi

step 6 "GET plan detail · currentPhase + bundleSummary 字段完整"
RAW=$(_http GET "/admin/workflow/plans/$ACTIVE_PLAN_ID" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
PHASE_VAL=$(echo "$BODY" | jq -r '.data.currentPhase')
BUNDLE_COUNT=$(echo "$BODY" | jq -r '.data.bundleSummary | length')
if [[ "$BUNDLE_COUNT" -ge 1 ]]; then
  pass "plan detail · phase=$PHASE_VAL bundles=$BUNDLE_COUNT"
else
  bug "plan detail bundleSummary" ">=1 bundle" "$BUNDLE_COUNT" "P0"
  report; exit 1
fi

# ========== Phase C: Bundle 附着 ==========
phase "C: Bundle 附着 + stepSummary"

step 7 "Plan 下有 bundle · 取首个 bundleInstanceId"
BUNDLE_ID=$(echo "$BODY" | jq -r '.data.bundleSummary[0].bundleInstanceId')
BUNDLE_CODE=$(echo "$BODY" | jq -r '.data.bundleSummary[0].bundleCode')
pass "bundleInstanceId=$BUNDLE_ID bundleCode=$BUNDLE_CODE"

step 8 "GET bundle detail · steps 数组非空"
RAW=$(_http GET "/admin/workflow/bundles/$BUNDLE_ID" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
STEPS_COUNT=$(echo "$BODY" | jq -r '.data.steps | length')
if [[ "$STEPS_COUNT" -ge 1 ]]; then
  pass "bundle has $STEPS_COUNT steps"
else
  bug "bundle steps" ">=1" "$STEPS_COUNT" "P0"
  report; exit 1
fi

step 9 "bundle.parentPlanId 应等于 ACTIVE Plan"
PARENT_ID=$(echo "$BODY" | jq -r '.data.parentPlanId')
if [[ "$PARENT_ID" == "$ACTIVE_PLAN_ID" ]]; then
  pass "bundle.parentPlanId=$PARENT_ID 正确挂 Plan"
else
  bug "parentPlanId" "$ACTIVE_PLAN_ID" "$PARENT_ID" "P0"
fi

# ========== Phase D: Step 完成链路 ==========
phase "D: Step complete → progressPct 提升"

step 10 "取 TODO step · 记录 stepInstanceId"
TODO_STEP_ID=$(echo "$BODY" | jq -r '[.data.steps[]? | select(.status=="TODO")][0].stepInstanceId // empty')
TODO_STEP_CODE=$(echo "$BODY" | jq -r '[.data.steps[]? | select(.status=="TODO")][0].stepCode // empty')
if [[ -n "$TODO_STEP_ID" ]]; then
  pass "TODO step found id=$TODO_STEP_ID code=$TODO_STEP_CODE"
else
  bug "TODO step" "存在" "all done/skipped?" "P1"
  # 跳过 Phase D 进 Phase F
  TODO_STEP_ID=""
fi

if [[ -n "$TODO_STEP_ID" ]]; then
  step 11 "POST /admin/workflow/steps/$TODO_STEP_ID/complete"
  RAW=$(_http POST "/admin/workflow/steps/$TODO_STEP_ID/complete" "$ADMIN_TOKEN" '{}')
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    pass "step complete HTTP $CODE"
  else
    bug "step complete" "HTTP 2xx" "$CODE: ${BODY:0:200}" "P0"
  fi

  step 12 "完成后 GET bundle · 该 step status=DONE"
  RAW=$(_http GET "/admin/workflow/bundles/$BUNDLE_ID" "$ADMIN_TOKEN")
  BODY=$(_http_body "$RAW")
  STEP_STATUS=$(echo "$BODY" | jq -r "[.data.steps[]? | select(.stepInstanceId==$TODO_STEP_ID)][0].status")
  if [[ "$STEP_STATUS" == "DONE" ]]; then
    pass "step $TODO_STEP_ID status=DONE"
  else
    bug "step status" "DONE" "$STEP_STATUS" "P0"
  fi

  step 13 "bundle completionProgressPct > 0"
  PCT=$(echo "$BODY" | jq -r '.data.completionProgressPct // 0')
  if (( $(echo "$PCT > 0" | bc -l 2>/dev/null || echo 0) )); then
    pass "progressPct=$PCT"
  else
    bug "progressPct" ">0" "$PCT" "P1"
  fi
fi

# ========== Phase E: 二次 orchestrate 幂等 ==========
phase "E: 二次 orchestrate 幂等(不创建重复 Plan/Bundle)"

step 14 "再次 POST orchestrate"
RAW=$(_http POST "/admin/workflow/orchestrate" "$ADMIN_TOKEN" "{\"personaKey\":\"$PERSONA\"}")
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "2nd orchestrate HTTP $CODE"
else
  bug "2nd orchestrate" "HTTP 2xx" "$CODE: ${BODY:0:200}" "P0"
fi

step 15 "ACTIVE Plan 数量应 == 1(不产生重复 Plan)"
RAW=$(_http GET "/admin/workflow/plans?personaKey=$PERSONA" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
ACTIVE_COUNT=$(echo "$BODY" | jq -r '[.data.content[]? | select(.status=="ACTIVE")] | length')
if [[ "$ACTIVE_COUNT" == "1" ]]; then
  pass "ACTIVE Plan count=1 幂等"
else
  bug "active plan count after 2nd orchestrate" "1" "$ACTIVE_COUNT" "P0"
fi

# ========== Phase F: Plan close 级联 ==========
phase "F: Plan close 级联验证"

step 16 "POST /admin/workflow/plans/$ACTIVE_PLAN_ID/close"
RAW=$(_http POST "/admin/workflow/plans/$ACTIVE_PLAN_ID/close" "$ADMIN_TOKEN" '{"closeCode":"CANCELLED","reasonText":"05 lifecycle E2E"}')
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "plan close HTTP $CODE"
else
  bug "plan close" "HTTP 2xx" "$CODE: ${BODY:0:200}" "P0"
fi

step 17 "关闭后 Plan.status = CANCELLED 或 CLOSED"
RAW=$(_http GET "/admin/workflow/plans/$ACTIVE_PLAN_ID" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
PLAN_STATUS=$(echo "$BODY" | jq -r '.data.status')
if [[ "$PLAN_STATUS" == "CANCELLED" || "$PLAN_STATUS" == "CLOSED" ]]; then
  pass "Plan.status=$PLAN_STATUS"
else
  bug "Plan status after close" "CANCELLED 或 CLOSED" "$PLAN_STATUS" "P0"
fi

step 18 "子 bundle 应级联 CANCELLED(方案 B · S4 拍板)"
RAW=$(_http GET "/admin/workflow/bundles/$BUNDLE_ID" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
BUNDLE_STATUS=$(echo "$BODY" | jq -r '.data.status')
if [[ "$BUNDLE_STATUS" == "CANCELLED" ]]; then
  pass "bundle.status=CANCELLED 级联生效"
else
  bug "bundle cascade close" "CANCELLED" "$BUNDLE_STATUS · 方案 B 级联逻辑可能未生效" "P0"
fi

step 19 "剩余 TODO steps 应级联 SKIPPED · reason=BUNDLE_CASCADE_CLOSE"
SKIPPED_COUNT=$(echo "$BODY" | jq -r '[.data.steps[]? | select(.status=="SKIPPED")] | length')
if [[ "$SKIPPED_COUNT" -ge 1 ]]; then
  pass "steps SKIPPED count=$SKIPPED_COUNT"
else
  bug "step cascade" ">=1 SKIPPED" "$SKIPPED_COUNT" "P1"
fi

step 20 "plan_change_log 应有 close 事件"
RAW=$(_http GET "/admin/workflow/plans/$ACTIVE_PLAN_ID/change-log" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
LOG_COUNT=$(echo "$BODY" | jq -r '.data | length // 0')
if [[ "$LOG_COUNT" -ge 1 ]]; then
  pass "change-log count=$LOG_COUNT"
else
  bug "plan change-log" ">=1" "$LOG_COUNT" "P2"
fi

report
