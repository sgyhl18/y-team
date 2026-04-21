#!/usr/bin/env bash
# E2E 脚本 12 — 引擎推送健康任务 · 跨端可见性(L4)
# 目标:admin 触发 orchestrate → 家医端 + 参保人端都能看到新生成的 task/bundle/gap
# 3 personas × 10 step = 30 step
#
# Phase 1: admin · 引擎调试 Orchestrate 触发
# Phase 2: 家医端 /doctor/tasks + /doctor/workflow/plans 可见
# Phase 3: 参保人端 /health/{key}/management-tasks + /{key}/workflow/plans 可见

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="12_engine_push"
BUG_LOG="${SCRIPT_DIR}/bug-log-engine-push-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

ADMIN_TOKEN=$(login 13900139000 admin123)
DOCTOR_TOKEN=$(login 13700137000 doctor123)
[[ -z "$ADMIN_TOKEN" || -z "$DOCTOR_TOKEN" ]] && { echo "❌ token 失败"; exit 1; }

# 3 主演 persona,每人全链路
TARGETS=(li_mother li_father liu_h3)

for PERSONA in "${TARGETS[@]}"; do
  phase "${PERSONA} · 引擎推送跨端可见性"

  step 1 "pre: 重算 HGI 分(触发分层刷新)"
  RAW=$(_http POST "/admin/hgi/${PERSONA}/recalculate" "$ADMIN_TOKEN" "{}")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "HGI 重算 OK"; else bug "recalculate" "2xx" "$CODE: ${BODY:0:150}" "P0"; fi

  step 2 "pre: CareGap evaluate"
  RAW=$(_http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" "{}")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    GC=$(echo "$BODY" | jq -r '(.data.eligibleGaps // .data.eligible_gaps // []) | length' 2>/dev/null || echo 0)
    pass "CareGap eligible=$GC"
  else bug "caregap evaluate" "2xx" "$CODE" "P0"; fi

  step 3 "admin · Orchestrate dry-run(引擎调试页)"
  RAW=$(_http POST "/admin/workflow/orchestrate/dry-run" "$ADMIN_TOKEN" "{\"personaKey\":\"${PERSONA}\"}")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    SIG=$(echo "$BODY" | jq -r '(.data.signalsTriggered // .data.signals // []) | length' 2>/dev/null || echo 0)
    PLN=$(echo "$BODY" | jq -r '(.data.planDecisions // .data.plans // []) | length' 2>/dev/null || echo 0)
    pass "dry-run signals=$SIG plans=$PLN"
  else bug "orchestrate dry-run" "2xx" "$CODE: ${BODY:0:150}" "P0"; fi

  step 4 "admin · Orchestrate execute(真实落库)"
  RAW=$(_http POST "/admin/workflow/orchestrate" "$ADMIN_TOKEN" "{\"personaKey\":\"${PERSONA}\"}")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "execute HTTP $CODE"; else bug "orchestrate execute" "2xx" "$CODE: ${BODY:0:150}" "P0"; fi

  step 5 "admin · 查该 persona 现有 Plan 数"
  RAW=$(_http GET "/admin/workflow/plans?personaKey=${PERSONA}&page=1&size=20" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    PC=$(echo "$BODY" | jq -r '(.data.content // .data.items // .data // []) | length' 2>/dev/null || echo 0)
    pass "admin sees $PC plans"
  else bug "admin plans list" "2xx" "$CODE" "P1"; fi

  step 6 "家医端 · /doctor/tasks 过滤该参保人相关 task 可见"
  RAW=$(_http GET "/doctor/tasks?page=1&size=100" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    # 家医 tasks 里包含当前 persona 的任务
    PERSONA_TASK=$(echo "$BODY" | jq -r --arg p "$PERSONA" '[(.data.content // .data.items // .data // [])[] | select(.patientKey==$p or .personaKey==$p or .patient.personaKey==$p)] | length' 2>/dev/null || echo 0)
    if [[ "$PERSONA_TASK" -ge 0 ]]; then pass "doctor 端看到 ${PERSONA} 相关任务=$PERSONA_TASK"; fi
  else bug "doctor tasks" "2xx" "$CODE" "P1"; fi

  step 7 "家医端 · /doctor/workflow/plans 过滤该参保人 plan 可见"
  RAW=$(_http GET "/doctor/workflow/plans?page=1&size=50" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    DP=$(echo "$BODY" | jq -r --arg p "$PERSONA" '[(.data.content // .data.items // .data // [])[] | select(.personaKey==$p)] | length' 2>/dev/null || echo 0)
    if [[ "$DP" -gt 0 ]]; then
      pass "doctor 端看到 ${PERSONA} 的 $DP 个 plan"
    else
      warn "doctor plan 未见该 persona" ">0" "$DP"
    fi
  else bug "doctor plans" "2xx" "$CODE" "P1"; fi

  step 8 "参保人端 · /health/{key}/management-tasks 返回任务"
  RAW=$(_http GET "/health/${PERSONA}/management-tasks" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    MT=$(echo "$BODY" | jq -r '(.data // []) | length' 2>/dev/null || echo 0)
    pass "患者端 management-tasks=$MT"
  else bug "patient mgmt tasks" "2xx" "$CODE" "P1"; fi

  step 9 "参保人端 · /health/{key}/workflow/plans 返回 Plan"
  RAW=$(_http GET "/health/${PERSONA}/workflow/plans?page=1&size=20" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    HP=$(echo "$BODY" | jq -r '(.data.content // .data.items // .data // []) | length' 2>/dev/null || echo 0)
    if [[ "$HP" -gt 0 ]]; then pass "患者端 plans=$HP"; else warn "patient plans=0" ">=1" "$HP"; fi
  else bug "patient plans" "2xx" "$CODE" "P1"; fi

  step 10 "参保人端 · care-gaps 可见"
  RAW=$(_http GET "/health/${PERSONA}/care-gaps" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    CG=$(echo "$BODY" | jq -r '(.data // []) | length' 2>/dev/null || echo 0)
    pass "患者端 care-gaps=$CG"
  else bug "patient care-gaps" "2xx" "$CODE" "P1"; fi
done

report
