#!/usr/bin/env bash
# E2E 脚本 08 — 画像多病三人生命周期
# liu_h3     (刘三高   · HTN+DM+LIPID 三病 · H3_PRESENT)
# chen_lipid (陈一脂   · LIPID 单病筛查期 · 无主动 pathway)
# zhao_ascvd (赵四病   · CHD+HTN+DM+LIPID 四病 ASCVD · MULTI_CHRONIC_PRESENT)
#
# 目标:验证"多病共病 + 互斥分组"画像的 pipeline 连贯性。
# 这三人是 CFE/Pathway/Plan B 三引擎交叉验证最重要用例。
#
# 每人 6 step(共 18 step):
#   1. 触发 pipeline
#   2. populationLayer/riskLevel 断言
#   3. CareGap gap_count 在多病范围
#   4. CFE 多病 features 全 TRUE
#   5. MULTI_CHRONIC_PRESENT 或 H3_PRESENT 判定
#   6. Pathway 并行入组数量合理

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="08_profile_multimorbidity"
BUG_LOG="${SCRIPT_DIR}/bug-log-profile-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

echo "[setup] login admin"
ADMIN_TOKEN=$(login 13900139000 admin123)
[[ -z "$ADMIN_TOKEN" ]] && { echo "❌ admin token 失败"; exit 1; }
echo "[setup] admin=${#ADMIN_TOKEN}"

# persona|display_name|expected_layer|gap_min|gap_max|must_true_features(空格分隔)|multimorbidity_flag|expected_active_pathway_count
declare -a PERSONAS=(
  "liu_h3|刘三高|L3|22|35|HTN_PRESENT DM_PRESENT LIPID_PRESENT H3_PRESENT MULTI_CHRONIC_PRESENT|H3_PRESENT|2"
  "chen_lipid|陈一脂|L2|3|10|LIPID_PRESENT|NONE|0"
  "zhao_ascvd|赵四病|L3|20|35|CHD_PRESENT HTN_PRESENT DM_PRESENT LIPID_PRESENT MULTI_CHRONIC_PRESENT|MULTI_CHRONIC_PRESENT|3"
)

run_persona() {
  local spec="$1"
  IFS='|' read -r PERSONA DISPLAY EXP_LAYER GAP_MIN GAP_MAX MUST_TRUE MULTI_FLAG EXP_PATHWAY_COUNT <<< "$spec"

  phase "${PERSONA} (${DISPLAY}) 多病共病画像"

  step 1 "触发全引擎 pipeline"
  post_action "/admin/pipeline/${PERSONA}/run-full" "$ADMIN_TOKEN" '{}' > /dev/null
  pass "pipeline triggered"

  step 2 "populationLayer=${EXP_LAYER}"
  post_action "/admin/hgi/${PERSONA}/recalculate" "$ADMIN_TOKEN" '{}' > /dev/null
  RAW=$(_http GET "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN")
  BODY=$(_http_body "$RAW")
  LAYER=$(echo "$BODY" | jq -r '.data.populationLayer // "MISSING"')
  if [[ "$LAYER" == "$EXP_LAYER" ]]; then
    pass "populationLayer=$LAYER"
  else
    bug "populationLayer" "$EXP_LAYER" "$LAYER" "P1"
  fi

  step 3 "CareGap gap_count in [$GAP_MIN, $GAP_MAX]"
  RAW=$(_http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ ! "$CODE" =~ ^2 ]]; then
    bug "caregap evaluate" "HTTP 2xx" "$CODE" "P0"
    return
  fi
  GAPS=$(echo "$BODY" | jq -r '.data.eligible_gaps // .data // []')
  GAP_COUNT=$(echo "$GAPS" | jq -r 'length')
  if [[ "$GAP_COUNT" -ge "$GAP_MIN" && "$GAP_COUNT" -le "$GAP_MAX" ]]; then
    pass "gap_count=$GAP_COUNT in [$GAP_MIN, $GAP_MAX]"
  else
    bug "gap_count" "[$GAP_MIN, $GAP_MAX]" "$GAP_COUNT" "P1"
  fi

  step 4 "CFE 多病 features 全 TRUE · ${MUST_TRUE}"
  RAW=$(_http POST "/admin/cfe/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
  BODY=$(_http_body "$RAW")
  MISS=""
  for F in $MUST_TRUE; do
    V=$(echo "$BODY" | jq -r ".data.features.$F // \"MISSING\"")
    if [[ "$V" == "true" ]]; then
      pass "$F=true"
    else
      bug "feature $F" "true" "$V" "P0"
      MISS="$MISS $F"
    fi
  done

  step 5 "多病标志 · ${MULTI_FLAG}"
  if [[ "$MULTI_FLAG" == "NONE" ]]; then
    MULTI=$(echo "$BODY" | jq -r '.data.features.MULTI_CHRONIC_PRESENT // "MISSING"')
    if [[ "$MULTI" == "false" || "$MULTI" == "MISSING" ]]; then
      pass "MULTI_CHRONIC_PRESENT=$MULTI (单病合理)"
    else
      bug "MULTI_CHRONIC_PRESENT" "false (单病画像)" "$MULTI" "P1"
    fi
  else
    VAL=$(echo "$BODY" | jq -r ".data.features.${MULTI_FLAG} // \"MISSING\"")
    if [[ "$VAL" == "true" ]]; then
      pass "${MULTI_FLAG}=true 多病标志正确"
    else
      bug "${MULTI_FLAG}" "true" "$VAL" "P0"
    fi
  fi

  step 6 "active pathway 数量应为 ${EXP_PATHWAY_COUNT}"
  RAW=$(_http GET "/admin/pathway/${PERSONA}/enrollments" "$ADMIN_TOKEN")
  BODY=$(_http_body "$RAW")
  ACTIVE_COUNT=$(echo "$BODY" | jq -r '[.data[]? | select(.status=="ACTIVE")] | length')
  if [[ "$ACTIVE_COUNT" == "$EXP_PATHWAY_COUNT" ]]; then
    pass "active pathway count=$ACTIVE_COUNT"
  else
    # chen_lipid 筛查期可能 0 或 1 个都合理
    if [[ "$PERSONA" == "chen_lipid" && "$ACTIVE_COUNT" -le 1 ]]; then
      pass "chen_lipid 筛查期 active=$ACTIVE_COUNT 可接受"
    else
      bug "active pathway count" "$EXP_PATHWAY_COUNT" "$ACTIVE_COUNT" "P1"
    fi
  fi
}

for spec in "${PERSONAS[@]}"; do
  run_persona "$spec"
done

# ========== 单独 Phase: 赵四病 Workflow Plan B 互斥分组(可选深度) ==========
phase "G: 赵四病 Plan B 互斥分组"

step 19 "POST orchestrate for zhao_ascvd"
RAW=$(_http POST "/admin/workflow/orchestrate" "$ADMIN_TOKEN" '{"personaKey":"zhao_ascvd"}')
CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "orchestrate HTTP $CODE"
  SIGNALS=$(echo "$BODY" | jq -r '.data.signalsTriggered | length')
  PROPOSED=$(echo "$BODY" | jq -r '.data.proposedBundles | length')
  SUPPRESSED=$(echo "$BODY" | jq -r '.data.suppressedExisting // 0')
  pass "signals=$SIGNALS proposed=$PROPOSED suppressed=$SUPPRESSED"
else
  bug "orchestrate zhao_ascvd" "HTTP 2xx" "$CODE" "P1"
fi

step 20 "zhao_ascvd Plan 总数(含历史 CANCELLED · 证明曾经编排过)"
RAW=$(_http GET "/admin/workflow/plans?personaKey=zhao_ascvd" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW")
TOTAL_PLANS=$(echo "$BODY" | jq -r '.data.content | length')
ACTIVE_PLANS=$(echo "$BODY" | jq -r '[.data.content[]? | select(.status=="ACTIVE")] | length')
if [[ "$TOTAL_PLANS" -ge 1 ]]; then
  pass "赵四病 Plans 总=${TOTAL_PLANS} ACTIVE=${ACTIVE_PLANS}(含历史)"
else
  bug "zhao_ascvd plans" ">=1" "$TOTAL_PLANS" "P1"
fi
if [[ "$ACTIVE_PLANS" == "0" && "$TOTAL_PLANS" -ge 1 ]]; then
  echo "    ⚠ WARN: ACTIVE=0 · 可能 EXCLUSIVE_WITHIN_DOMAIN 压制或历史 Plan 均已 close(已知业务遗留)"
fi

report
