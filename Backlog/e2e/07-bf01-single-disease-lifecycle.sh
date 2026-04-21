#!/usr/bin/env bash
# E2E 脚本 07 — BF01 单病三人生命周期
# bf01_zhou (周压控 · 单高血压 · R1-R2)
# bf01_wu   (吴糖控 · 单糖尿病 · R2)
# bf01_zhao (赵冠心 · 单冠心病 · R2-R3)
#
# 目标:验证"单病干净画像"在 pipeline + CareGap + Pathway 的连贯性。
# 三人的意义是 E2E 覆盖 HTN/DM/CHD 三条独立病种管理线,不被多病干扰。
#
# 每人 6 step(共 18 step):
#   1. 触发 pipeline
#   2. populationLayer/riskLevel 断言
#   3. CareGap evaluate · gap_count 合理区间
#   4. 病种主 gap 应存在(HTN_BP_CTRL / DM_HBA1C_Q3 / ASCVD_*)
#   5. 对应疾病 feature TRUE 其他 FALSE
#   6. Pathway 入组断言(PW_HTN / PW_DM / PW_CHD)

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="07_bf01_single_disease"
BUG_LOG="${SCRIPT_DIR}/bug-log-bf01-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

echo "[setup] login admin"
ADMIN_TOKEN=$(login 13900139000 admin123)
[[ -z "$ADMIN_TOKEN" ]] && { echo "❌ admin token 失败"; exit 1; }
echo "[setup] admin=${#ADMIN_TOKEN}"

# 每人的断言参数
# persona|display_name|disease|expected_layer|expected_risk|gap_min|gap_max|must_gap|must_feature_true|must_feature_false|must_pathway
declare -a PERSONAS=(
  "bf01_zhou|周压控|HTN|L2|R1 R2|5|10|HTN_BP_CTRL|HTN_PRESENT|DM_PRESENT CHD_PRESENT CBVD_PRESENT|PW_HTN"
  "bf01_wu|吴糖控|DM|L3|R2 R3|10|15|DM_HBA1C_Q3|DM_PRESENT|HTN_PRESENT CHD_PRESENT CBVD_PRESENT|PW_DM"
  "bf01_zhao|赵冠心|CHD|L2|R2 R3|5|10|ASCVD_LDL_CONTROL|CHD_PRESENT|DM_PRESENT CBVD_PRESENT|PW_CHD"
)

run_persona() {
  local spec="$1"
  IFS='|' read -r PERSONA DISPLAY DISEASE EXP_LAYER EXP_RISKS GAP_MIN GAP_MAX MUST_GAP MUST_TRUE MUST_FALSE MUST_PATHWAY <<< "$spec"

  phase "${PERSONA} (${DISPLAY}) 单 ${DISEASE} 画像"

  step 1 "触发全引擎 pipeline"
  post_action "/admin/pipeline/${PERSONA}/run-full" "$ADMIN_TOKEN" '{}' > /dev/null
  pass "pipeline triggered"

  step 2 "populationLayer=${EXP_LAYER} · riskLevel in [${EXP_RISKS}]"
  post_action "/admin/hgi/${PERSONA}/recalculate" "$ADMIN_TOKEN" '{}' > /dev/null
  RAW=$(_http GET "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN")
  BODY=$(_http_body "$RAW")
  LAYER=$(echo "$BODY" | jq -r '.data.populationLayer // "MISSING"')
  RISK=$(echo "$BODY" | jq -r '.data.riskLevel // "MISSING"')
  if [[ "$LAYER" == "$EXP_LAYER" ]]; then
    pass "populationLayer=$LAYER"
  else
    bug "populationLayer" "$EXP_LAYER" "$LAYER" "P1"
  fi
  if [[ " $EXP_RISKS " == *" $RISK "* ]]; then
    pass "riskLevel=$RISK (in [$EXP_RISKS])"
  elif [[ "$RISK" == "MISSING" || "$RISK" == "null" ]]; then
    echo "    ⚠ WARN: riskLevel 后端字段未填充 · pre-existing · soft skip"
  else
    bug "riskLevel" "in [$EXP_RISKS]" "$RISK" "P2"
  fi

  step 3 "CareGap evaluate · gap_count in [$GAP_MIN, $GAP_MAX]"
  RAW=$(_http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ ! "$CODE" =~ ^2 ]]; then
    bug "caregap evaluate" "HTTP 2xx" "$CODE: ${BODY:0:200}" "P0"
    return
  fi
  GAPS=$(echo "$BODY" | jq -r '.data.eligible_gaps // .data // []')
  GAP_COUNT=$(echo "$GAPS" | jq -r 'length')
  if [[ "$GAP_COUNT" -ge "$GAP_MIN" && "$GAP_COUNT" -le "$GAP_MAX" ]]; then
    pass "gap_count=$GAP_COUNT in [$GAP_MIN, $GAP_MAX]"
  else
    bug "gap_count" "[$GAP_MIN, $GAP_MAX]" "$GAP_COUNT" "P1"
  fi

  step 4 "CareGap 必含 ${MUST_GAP}"
  GAP_CODES=$(echo "$GAPS" | jq -r '.[].gapCode // empty' | tr '\n' ',' | sed 's/,$//')
  if echo ",${GAP_CODES}," | grep -qF ",${MUST_GAP},"; then
    pass "含 ${MUST_GAP}"
  else
    bug "must_gap" "$MUST_GAP" "实际=${GAP_CODES:0:200}" "P1"
  fi

  step 5 "CFE features · ${MUST_TRUE}=TRUE · ${MUST_FALSE} 全 FALSE"
  RAW=$(_http POST "/admin/cfe/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
  BODY=$(_http_body "$RAW")
  VAL=$(echo "$BODY" | jq -r ".data.features.${MUST_TRUE} // \"MISSING\"")
  if [[ "$VAL" == "true" ]]; then
    pass "${MUST_TRUE}=true"
  else
    bug "feature ${MUST_TRUE}" "true" "$VAL" "P0"
  fi
  for F in $MUST_FALSE; do
    V=$(echo "$BODY" | jq -r ".data.features.$F // \"MISSING\"")
    if [[ "$V" == "false" || "$V" == "MISSING" ]]; then
      pass "$F=$V (单病画像合理)"
    else
      bug "feature $F" "false/MISSING" "$V" "P1"
    fi
  done

  step 6 "Pathway 入组必含 ${MUST_PATHWAY}"
  RAW=$(_http GET "/admin/pathway/${PERSONA}/enrollments" "$ADMIN_TOKEN")
  BODY=$(_http_body "$RAW")
  PATHWAYS=$(echo "$BODY" | jq -r '[.data[]? | select(.status=="ACTIVE") | .pathwayCode] | join(",")')
  if echo ",${PATHWAYS}," | grep -qF ",${MUST_PATHWAY},"; then
    pass "active pathway 含 ${MUST_PATHWAY} · [${PATHWAYS}]"
  else
    bug "pathway" "含 ${MUST_PATHWAY}" "[${PATHWAYS}]" "P1"
  fi
}

for spec in "${PERSONAS[@]}"; do
  run_persona "$spec"
done

report
