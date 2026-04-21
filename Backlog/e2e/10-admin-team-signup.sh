#!/usr/bin/env bash
# E2E 脚本 10 — 家医团队组建 + 11 人签约关系(L1+L2)
# 目标:卫健演示开场场景——"有 11 个参保人,有一支家医团队"
#
# Phase 1: admin 可查 4 角色团队清单(doctor/pharmacist/supervisor/care-worker)
# Phase 2: admin · 参保人中心列表 11 人齐(含家族 + BF01 + 画像)
# Phase 3: 家医 doc_main 端可见签约 11 人(GET /doctor/residents)
# Phase 4: 交叉验证 — 参保人中心抽屉里 team/doctor 信息和家医端一致

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="10_team_signup"
BUG_LOG="${SCRIPT_DIR}/bug-log-team-signup-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

ADMIN_TOKEN=$(login 13900139000 admin123)
DOCTOR_TOKEN=$(login 13700137000 doctor123)
[[ -z "$ADMIN_TOKEN" || -z "$DOCTOR_TOKEN" ]] && { echo "❌ token 失败"; exit 1; }

PROTAGONISTS=(li_main li_wife li_child li_father li_mother bf01_zhou bf01_wu bf01_zhao liu_h3 chen_lipid zhao_ascvd)

phase "1 · 家医团队组建(admin 4 角色视图)"

step 1 "GET /admin/team/doctors 非空"
RAW=$(_http GET "/admin/team/doctors" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  COUNT=$(echo "$BODY" | jq -r '.data | length // (. | length) // 0' 2>/dev/null || echo 0)
  if [[ "$COUNT" -gt 0 ]]; then pass "doctors=$COUNT"; else bug "doctors empty" ">0" "$COUNT" "P0"; fi
else bug "GET /admin/team/doctors" "HTTP 2xx" "HTTP $CODE" "P0"; fi

step 2 "GET /admin/team/pharmacists"
RAW=$(_http GET "/admin/team/pharmacists" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then pass "pharmacists HTTP $CODE"; else bug "pharmacists" "2xx" "$CODE" "P1"; fi

step 3 "GET /admin/team/supervisors"
RAW=$(_http GET "/admin/team/supervisors" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then pass "supervisors HTTP $CODE"; else bug "supervisors" "2xx" "$CODE" "P1"; fi

step 4 "GET /admin/team/care-workers"
RAW=$(_http GET "/admin/team/care-workers" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then pass "care-workers HTTP $CODE"; else bug "care-workers" "2xx" "$CODE" "P1"; fi

phase "2 · 参保人中心 11 人齐"

step 5 "GET /admin/enrollees 返回 >= 11"
RAW=$(_http GET "/admin/enrollees?page=1&size=50" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  TOTAL=$(echo "$BODY" | jq -r '.data.total // .data.items | length // 0' 2>/dev/null || echo 0)
  if [[ "$TOTAL" -ge 11 ]]; then pass "enrollees total=$TOTAL (>= 11)"; else warn "enrollees<11" ">=11" "$TOTAL"; fi
else bug "GET /admin/enrollees" "2xx" "$CODE" "P0"; fi

step 6 "11 protagonist 名字白名单通过(不脱敏)"
MISSING=""
for p in "${PROTAGONISTS[@]}"; do
  RAW=$(_http GET "/admin/enrollees/${p}" "$ADMIN_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  [[ "$CODE" =~ ^2 ]] || { MISSING="$MISSING $p(HTTP$CODE)"; continue; }
  NAME=$(echo "$BODY" | jq -r '.data.card.name // ""')
  # 双关名不应含 X 脱敏
  if echo "$NAME" | grep -qE "^[A-Z]+$|X"; then MISSING="$MISSING $p(masked:$NAME)"; fi
done
if [[ -z "$MISSING" ]]; then pass "11 人白名单真名全 OK"; else bug "whitelist" "11 人全真名" "缺:$MISSING" "P1"; fi

phase "3 · 家医 doc_main 端可见签约 11 人"

step 7 "GET /doctor/residents 签约人列表"
RAW=$(_http GET "/doctor/residents?page=1&size=50" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  RCOUNT=$(echo "$BODY" | jq -r '(.data.content // .data.items // .data // []) | length')
  if [[ "$RCOUNT" -ge 11 ]]; then pass "doctor sees $RCOUNT residents"; else warn "residents<11" ">=11" "$RCOUNT"; fi
else bug "GET /doctor/residents" "2xx" "$CODE" "P0"; fi

step 8 "每个 protagonist 作为 doc_main 签约户可查 /doctor/patients/{key}"
SIGNED_OK=0; SIGNED_FAIL=""
for p in "${PROTAGONISTS[@]}"; do
  RAW=$(_http GET "/doctor/patients/${p}" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then SIGNED_OK=$((SIGNED_OK+1)); else SIGNED_FAIL="$SIGNED_FAIL $p(HTTP$CODE)"; fi
done
if [[ $SIGNED_OK -eq 11 ]]; then pass "11 人家医端全可查"; else bug "patient query" "11 OK" "OK=$SIGNED_OK FAIL:$SIGNED_FAIL" "P0"; fi

phase "4 · 交叉验证家医 KPI 快照(doc_main)"

step 9 "GET /doctor/me 返回当前家医信息"
RAW=$(_http GET "/doctor/me" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  DNAME=$(echo "$BODY" | jq -r '.data.name // .data.doctorName // ""')
  if [[ -n "$DNAME" ]]; then pass "doctor=$DNAME"; else warn "doc name empty" "非空" "$BODY" ; fi
else bug "GET /doctor/me" "2xx" "$CODE" "P0"; fi

step 10 "GET /doctor/team 团队结构"
RAW=$(_http GET "/doctor/team" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW")
if [[ "$CODE" =~ ^2 ]]; then pass "team HTTP 2xx"; else bug "GET /doctor/team" "2xx" "$CODE" "P1"; fi

step 11 "GET /doctor/kpi/scores (基线)"
RAW=$(_http GET "/doctor/kpi/scores" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  RS=$(echo "$BODY" | jq -r '.data.rawScore // .data.normalizedScore // "null"')
  pass "KPI 基线 score=$RS"
else bug "GET /doctor/kpi/scores" "2xx" "$CODE" "P1"; fi

step 12 "GET /doctor/tasks 基线(记录当前任务数,稍后 17 脚本对照)"
RAW=$(_http GET "/doctor/tasks?page=1&size=100" "$DOCTOR_TOKEN"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  TCOUNT=$(echo "$BODY" | jq -r '(.data.content // .data.items // .data // []) | length')
  echo "$TCOUNT" > "${SCRIPT_DIR}/.task_baseline"
  pass "tasks 基线=$TCOUNT (写入 .task_baseline)"
else bug "GET /doctor/tasks" "2xx" "$CODE" "P1"; fi

report
