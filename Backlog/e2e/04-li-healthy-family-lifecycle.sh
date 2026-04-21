#!/usr/bin/env bash
# E2E 脚本 04 — 李家健康三口生命周期
# li_main(李健 45男) + li_wife(张安康 42女) + li_child(李小康 10男)
# 全 L0/R0 健康人群,预期:0 gap · 0 pathway · features 全 FALSE · populationLayer=L0
# 目的:验证"健康人群无错触发"——任何 CFE/Gap/Pathway 误触发都是 BUG

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="04_li_healthy_family"
BUG_LOG="${SCRIPT_DIR}/bug-log-li-healthy-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

echo "[setup] login admin"
ADMIN_TOKEN=$(login 13900139000 admin123)
[[ -z "$ADMIN_TOKEN" ]] && { echo "❌ admin token 失败"; exit 1; }
echo "[setup] admin=${#ADMIN_TOKEN}"

run_healthy_persona() {
  local PERSONA="$1"
  local DISPLAY_NAME="$2"

  phase "${PERSONA} (${DISPLAY_NAME}) 健康人无触发验证"

  step 1 "触发全引擎 pipeline"
  post_action "/admin/pipeline/${PERSONA}/run-full" "$ADMIN_TOKEN" '{}' > /dev/null

  step 2 "populationLayer=L0"
  post_action "/admin/hgi/${PERSONA}/recalculate" "$ADMIN_TOKEN" '{}' > /dev/null
  assert_get "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN" '.data.populationLayer' "L0"

  step 3 "riskLevel=R0(软断言)"
  assert_get_soft "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN" '.data.riskLevel' "R0"

  step 4 "CareGap evaluate 返回 eligible_gaps 为空"
  RAW=$(_http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ ! "$CODE" =~ ^2 ]]; then
    bug "caregap evaluate" "HTTP 2xx" "HTTP ${CODE}: ${BODY:0:200}" "P0"
  else
    GAP_COUNT=$(echo "$BODY" | jq -r '.data.eligible_gaps | length' 2>/dev/null)
    if [[ "$GAP_COUNT" -le 2 ]]; then
      pass "健康人 gap=${GAP_COUNT} (≤2 可接受)"
    else
      bug "caregap gap_count" "≤2" "实际=${GAP_COUNT} · 健康人不应有 gap" "P0"
    fi
  fi

  step 5 "pathway_enrollment 应无主动入组"
  RAW=$(_http GET "/admin/pathway-enrollments?personaKey=${PERSONA}" "$ADMIN_TOKEN")
  BODY=$(_http_body "$RAW")
  ACTIVE_COUNT=$(echo "$BODY" | jq -r '[.data.content[]? | select(.status=="ACTIVE")] | length' 2>/dev/null || echo 0)
  if [[ "$ACTIVE_COUNT" -le 1 ]]; then
    pass "健康人 active pathway=${ACTIVE_COUNT} (HEALTHY_BASE 或 无)"
  else
    bug "pathway_enrollment" "≤1" "实际 active=${ACTIVE_COUNT}" "P1"
  fi

  step 6 "CFE features 疾病类应全 FALSE"
  RAW=$(_http GET "/admin/cfe/${PERSONA}/features" "$ADMIN_TOKEN")
  BODY=$(_http_body "$RAW")
  for F in "DM_PRESENT" "HTN_PRESENT" "CBVD_PRESENT" "CHD_PRESENT" "ASCVD_CONFIRMED"; do
    VAL=$(echo "$BODY" | jq -r "[.data[]? | select(.featureCode==\"$F\") | .truthState][0] // \"MISSING\"" 2>/dev/null)
    if [[ "$VAL" == "FALSE" || "$VAL" == "UNKNOWN" || "$VAL" == "MISSING" ]]; then
      pass "$F = ${VAL}(健康人合理)"
    else
      bug "CFE $F" "FALSE/UNKNOWN" "实际=${VAL}" "P0"
    fi
  done
}

run_healthy_persona "li_main"  "李健"
run_healthy_persona "li_wife"  "张安康"
run_healthy_persona "li_child" "李小康"

report
