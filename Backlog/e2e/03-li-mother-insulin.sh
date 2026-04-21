#!/usr/bin/env bash
# E2E 03 — 王大妈 T2DM 胰岛素升级 · discovery（feedback #36 硬禁区守则）

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="03_li_mother_insulin"
BUG_LOG="${SCRIPT_DIR}/bug-log-li-mother-insulin-$(date +%Y%m%d-%H%M%S).csv"
GAP_LOG="${SCRIPT_DIR}/gap-log-li-mother-insulin-$(date +%Y%m%d-%H%M%S).md"
SNAP="${SCRIPT_DIR}/snap-li-mother-insulin-$(date +%Y%m%d-%H%M%S)"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
mkdir -p "$SNAP"
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"
echo "# GAP — 王大妈胰岛素事件链路" > "$GAP_LOG"
echo "" >> "$GAP_LOG"

source "${SCRIPT_DIR}/lib.sh"

PERSONA="li_mother"
gap() { echo "  GAP $1 : $2"; echo "- [ ] **$1**: $2" >> "$GAP_LOG"; }

echo ""
echo "======= 王大妈 T2DM 胰岛素升级 discovery $(date '+%F %T') ======="
ADMIN_TOKEN=$(login 13900139000 admin123)
[[ -z "$ADMIN_TOKEN" ]] && { echo "login failed"; exit 1; }
echo "[setup] token len=${#ADMIN_TOKEN}"

# --- Phase A baseline ---
phase "A baseline snapshot"

step A1 "CFE features"
RAW=$(_http GET "/admin/cfe/${PERSONA}/results" "$ADMIN_TOKEN")
A1_CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
echo "$BODY" > "$SNAP/A1_cfe.json"
if [[ "$A1_CODE" =~ ^2 ]]; then
  CNT=$(jq -r '(.data // .) | if type=="array" then length else 0 end' "$SNAP/A1_cfe.json" 2>/dev/null || echo 0)
  pass "CFE count=$CNT"
else
  gap "A1-cfe" "/admin/cfe/${PERSONA}/results HTTP $A1_CODE"
fi

step A2 "H/P/R/L"
RAW=$(_http GET "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN")
A2_CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
echo "$BODY" > "$SNAP/A2_score.json"
H_BEFORE=$(jq -r '.data.hScore // "null"' "$SNAP/A2_score.json")
P_BEFORE=$(jq -r '.data.pScore // "null"' "$SNAP/A2_score.json")
R_BEFORE=$(jq -r '.data.riskLevel // "null"' "$SNAP/A2_score.json")
L_BEFORE=$(jq -r '.data.populationLayer // "null"' "$SNAP/A2_score.json")
M3PDC_BEFORE=$(jq -r '.data.hDimensions.m3Pdc // "null"' "$SNAP/A2_score.json" 2>/dev/null || echo null)
echo "  baseline H=$H_BEFORE P=$P_BEFORE R=$R_BEFORE L=$L_BEFORE M3PDC=$M3PDC_BEFORE"

step A3 "CareGap"
RAW=$(_http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
A3_CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
echo "$BODY" > "$SNAP/A3_caregap.json"
if [[ "$A3_CODE" =~ ^2 ]]; then
  GAP_BEFORE=$(jq -r '(.data.eligible_gaps // .data // []) | if type=="array" then (map(.gapCode // empty) | sort | join(",")) else "" end' "$SNAP/A3_caregap.json" 2>/dev/null)
  GAP_CNT_BEFORE=$(echo "$GAP_BEFORE" | tr ',' '\n' | grep -c . || echo 0)
  pass "CareGap count=$GAP_CNT_BEFORE"
else
  gap "A3-caregap" "HTTP $A3_CODE"
  GAP_BEFORE=""
  GAP_CNT_BEFORE=0
fi

step A4 "Pathway"
RAW=$(_http GET "/admin/pathway/${PERSONA}/enrollments" "$ADMIN_TOKEN")
A4_CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
echo "$BODY" > "$SNAP/A4_pathway.json"
if [[ "$A4_CODE" =~ ^2 ]]; then
  PW_BEFORE=$(jq -r '(.data // .) | if type=="array" then (map(.pathwayCode // empty) | sort | join(",")) else "" end' "$SNAP/A4_pathway.json" 2>/dev/null)
  pass "Pathway=${PW_BEFORE:-<empty>}"
else
  gap "A4-pathway" "HTTP $A4_CODE"
  PW_BEFORE=""
fi

step A5 "Medication list — 探测端点"
MED_LIST_OK=""
for P in "/admin/medications/${PERSONA}" "/admin/${PERSONA}/medications" "/health/${PERSONA}/medications" "/doctor/${PERSONA}/medications" "/admin/users/${PERSONA}/medications"; do
  RAW=$(_http GET "$P" "$ADMIN_TOKEN")
  CC=$(_http_code "$RAW")
  if [[ "$CC" =~ ^2 ]]; then
    MED_LIST_OK="$P"
    BODY=$(_http_body "$RAW"); echo "$BODY" > "$SNAP/A5_meds.json"
    break
  fi
done
if [[ -n "$MED_LIST_OK" ]]; then
  HAS_INS=$(jq -r '(.data // .) | if type=="array" then (map(select((.drugName // "")|test("胰岛素|insulin";"i"))) | length) else 0 end' "$SNAP/A5_meds.json" 2>/dev/null || echo 0)
  pass "Medication 端点 $MED_LIST_OK 可用，已含 insulin=$HAS_INS"
else
  gap "A5-med-list" "5 个候选 medication list 端点全不可用"
fi

# --- Phase B T0 insulin insert ---
phase "B T0 胰岛素录入（探测 insert 入口）"
INSULIN_PAYLOAD='{"icdCode":"E11","drugName":"甘精胰岛素（测试）","drugType":"insulin","startDate":"2026-04-18","pdcRatio":1.0}'
INS_OK=""
for P in "/admin/medications/${PERSONA}" "/admin/${PERSONA}/medications" "/doctor/${PERSONA}/medications" "/admin/users/${PERSONA}/medications" "/health/${PERSONA}/medications"; do
  RAW=$(_http POST "$P" "$ADMIN_TOKEN" "$INSULIN_PAYLOAD")
  CC=$(_http_code "$RAW")
  echo "  try POST $P → $CC"
  if [[ "$CC" =~ ^2 ]]; then INS_OK="$P"; break; fi
done

if [[ -z "$INS_OK" ]]; then
  gap "B-insulin-insert" "5 个 POST 候选端点全不可用，无法自动化录入胰岛素 — 需产品定义 API 或走 SQL"
  phase "C-degraded pipeline 幂等检测（无事件）"
  step C0 "pipeline run-full"
  post_action "/admin/pipeline/${PERSONA}/run-full" "$ADMIN_TOKEN" '{}' > /dev/null || true
  sleep 1
  RAW=$(_http GET "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN")
  BODY=$(_http_body "$RAW"); echo "$BODY" > "$SNAP/C0_score.json"
  H_AFTER=$(jq -r '.data.hScore // "null"' "$SNAP/C0_score.json")
  P_AFTER=$(jq -r '.data.pScore // "null"' "$SNAP/C0_score.json")
  L_AFTER=$(jq -r '.data.populationLayer // "null"' "$SNAP/C0_score.json")
  if [[ "$H_BEFORE" == "$H_AFTER" && "$P_BEFORE" == "$P_AFTER" && "$L_BEFORE" == "$L_AFTER" ]]; then
    pass "pipeline 幂等 OK (H=$H_BEFORE P=$P_BEFORE L=$L_BEFORE)"
  else
    bug "pipeline 非幂等" "H=$H_BEFORE P=$P_BEFORE L=$L_BEFORE" "H=$H_AFTER P=$P_AFTER L=$L_AFTER" "P2"
  fi
  echo ""
  echo "=== 报告 ==="
  echo "  Snapshot: $SNAP"
  echo "  GAP:      $GAP_LOG"
  echo "  BUG:      $BUG_LOG"
  report
  exit 0
fi

pass "insulin 插入成功 via $INS_OK"

# --- Phase C T+D 系统识别 diff ---
phase "C T+D 重跑 pipeline 对比"

step C1 "pipeline run-full"
post_action "/admin/pipeline/${PERSONA}/run-full" "$ADMIN_TOKEN" '{}' > /dev/null
sleep 2

step C2 "CFE diff"
RAW=$(_http GET "/admin/cfe/${PERSONA}/results" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW"); echo "$BODY" > "$SNAP/C2_cfe.json"
BEFORE_T=$(jq -r '(.data // .) | if type=="array" then (map(select(.truthState=="TRUE") | .featureCode) | sort | join(",")) else "" end' "$SNAP/A1_cfe.json" 2>/dev/null)
AFTER_T=$(jq -r '(.data // .) | if type=="array" then (map(select(.truthState=="TRUE") | .featureCode) | sort | join(",")) else "" end' "$SNAP/C2_cfe.json" 2>/dev/null)
if [[ "$BEFORE_T" == "$AFTER_T" ]]; then
  gap "C2-cfe-unchanged" "insulin 插入后 CFE TRUE features 完全不变 — 系统无 DM_ON_INSULIN / DM_HYPO_RISK_ACTIVE 等新信号识别"
else
  pass "CFE 有变化"
  echo "  before: $BEFORE_T"
  echo "  after : $AFTER_T"
fi

step C3 "H/M3_PDC diff"
RAW=$(_http GET "/health/${PERSONA}/score-explain" "$ADMIN_TOKEN")
BODY=$(_http_body "$RAW"); echo "$BODY" > "$SNAP/C3_score.json"
H_AFTER=$(jq -r '.data.hScore // "null"' "$SNAP/C3_score.json")
P_AFTER=$(jq -r '.data.pScore // "null"' "$SNAP/C3_score.json")
L_AFTER=$(jq -r '.data.populationLayer // "null"' "$SNAP/C3_score.json")
M3PDC_AFTER=$(jq -r '.data.hDimensions.m3Pdc // "null"' "$SNAP/C3_score.json" 2>/dev/null || echo null)
echo "  H:   $H_BEFORE → $H_AFTER"
echo "  P:   $P_BEFORE → $P_AFTER"
echo "  L:   $L_BEFORE → $L_AFTER"
echo "  M3PDC: $M3PDC_BEFORE → $M3PDC_AFTER"
if [[ "$H_BEFORE" == "$H_AFTER" && "$M3PDC_BEFORE" == "$M3PDC_AFTER" ]]; then
  gap "C3-hscore-unchanged" "insulin 后 H 分 + M3_PDC 完全无变化 — 胰岛素依从性可能未 per-ICD 分桶（CMS/PQA）或未进入 M3_PDC 重算"
fi

step C4 "CareGap diff"
RAW=$(_http POST "/admin/caregap/${PERSONA}/evaluate" "$ADMIN_TOKEN" '{}')
BODY=$(_http_body "$RAW"); echo "$BODY" > "$SNAP/C4_caregap.json"
GAP_AFTER=$(jq -r '(.data.eligible_gaps // .data // []) | if type=="array" then (map(.gapCode // empty) | sort | join(",")) else "" end' "$SNAP/C4_caregap.json" 2>/dev/null)
GAP_CNT_AFTER=$(echo "$GAP_AFTER" | tr ',' '\n' | grep -c . || echo 0)
echo "  count: $GAP_CNT_BEFORE → $GAP_CNT_AFTER"
NEW_G=$(comm -13 <(echo "$GAP_BEFORE" | tr ',' '\n' | sort -u) <(echo "$GAP_AFTER" | tr ',' '\n' | sort -u) | tr '\n' ',' | sed 's/,$//')
if [[ -n "$NEW_G" && "$NEW_G" != "," ]]; then
  pass "新增 CareGap: $NEW_G"
else
  gap "C4-caregap-no-upgrade" "无新增 CareGap — 缺 DM_INSULIN_HYPO_MONITOR / 强化 HbA1c 等胰岛素响应 gap"
fi

step C5 "派单给家医"
RAW=$(_http GET "/doctor/tasks/priority?personaKey=${PERSONA}" "$ADMIN_TOKEN")
CC=$(_http_code "$RAW")
if [[ "$CC" =~ ^2 ]]; then
  BODY=$(_http_body "$RAW")
  TASK_CNT=$(echo "$BODY" | jq -r '(.data // .) | if type=="array" then length else 0 end' 2>/dev/null || echo 0)
  pass "doctor task count=$TASK_CNT"
else
  gap "C5-doctor-task" "GET doctor tasks HTTP $CC"
fi

step C6 "参保人消息"
RAW=$(_http GET "/health/${PERSONA}/messages" "$ADMIN_TOKEN")
CC=$(_http_code "$RAW")
if [[ "$CC" =~ ^2 ]]; then
  BODY=$(_http_body "$RAW")
  MSG_CNT=$(echo "$BODY" | jq -r '(.data // .) | if type=="array" then length else 0 end' 2>/dev/null || echo 0)
  HAS=$(echo "$BODY" | jq -r '(.data // .) | if type=="array" then (map(select(((.content//.title//"")|test("胰岛素|insulin";"i")))) | length) else 0 end' 2>/dev/null || echo 0)
  echo "  msg=$MSG_CNT insulin_related=$HAS"
  [[ "$HAS" -eq 0 ]] && gap "C6-msg" "无胰岛素相关消息（共 $MSG_CNT 条）"
else
  gap "C6-msg-endpoint" "GET messages HTTP $CC"
fi

echo ""
echo "=== 报告 ==="
echo "  Snapshot: $SNAP"
echo "  GAP:      $GAP_LOG"
echo "  BUG:      $BUG_LOG"
report
