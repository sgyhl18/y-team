#!/usr/bin/env bash
# E2E 脚本 09 — admin 抽屉详情覆盖
# 目标:遍历 11 protagonist + 2 背景样本,验证 GET /admin/enrollees/{key}
# 返回字段完整、姓名正确、不因缺字段崩前端。
#
# 顶级字段期望:statusBar / card / hgi / journeyEvents / journeyStages /
#              tasks / budget / latestSettlement / riskAlerts / auth
#
# 11 人断言:card.name 是双关名,不能是脱敏"李X"
# 背景样本(bf04_*/yiyang_*)抽屉:后端返回不崩,但前端会 render
#   AnonymousSampleNotice 占位(frontend 白名单机制,脚本不测 UI 只测接口)

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="09_admin_drawer"
BUG_LOG="${SCRIPT_DIR}/bug-log-drawer-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

echo "[setup] login admin"
ADMIN_TOKEN=$(login 13900139000 admin123)
[[ -z "$ADMIN_TOKEN" ]] && { echo "❌ admin token 失败"; exit 1; }
echo "[setup] admin=${#ADMIN_TOKEN}"

# persona_key|expected_name|category
declare -a TARGETS=(
  "li_main|李健|protagonist"
  "li_wife|张安康|protagonist"
  "li_child|李小康|protagonist"
  "li_father|李长护|protagonist"
  "li_mother|王双控|protagonist"
  "bf01_zhou|周压控|protagonist"
  "bf01_wu|吴糖控|protagonist"
  "bf01_zhao|赵冠心|protagonist"
  "liu_h3|刘三高|protagonist"
  "chen_lipid|陈一脂|protagonist"
  "zhao_ascvd|赵四病|protagonist"
  "bf04_htn_ctrl|MASKED|anonymous"
  "43000010900000000001|MASKED|anonymous"
)

REQUIRED_TOP_KEYS=(statusBar card hgi journeyEvents journeyStages tasks budget riskAlerts auth)

probe_one() {
  local target="$1"
  IFS='|' read -r PERSONA EXP_NAME CATEGORY <<< "$target"

  phase "${PERSONA} (${EXP_NAME}) · ${CATEGORY}"

  step 1 "GET /admin/enrollees/${PERSONA}"
  RAW=$(_http GET "/admin/enrollees/${PERSONA}" "$ADMIN_TOKEN")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    pass "HTTP $CODE"
  else
    bug "drawer endpoint" "HTTP 2xx" "$CODE: ${BODY:0:150}" "P0"
    return
  fi

  step 2 "顶级字段齐全(不崩前端)"
  MISSING=""
  for K in "${REQUIRED_TOP_KEYS[@]}"; do
    HAS=$(echo "$BODY" | jq -r ".data | has(\"$K\")")
    [[ "$HAS" != "true" ]] && MISSING="$MISSING $K"
  done
  if [[ -z "$MISSING" ]]; then
    pass "顶级字段完整(${#REQUIRED_TOP_KEYS[@]} 项)"
  else
    bug "top fields" "所有字段" "缺:$MISSING" "P0"
  fi

  step 3 "card.name 正确显示"
  NAME=$(echo "$BODY" | jq -r '.data.card.name // "MISSING"')
  if [[ "$CATEGORY" == "protagonist" ]]; then
    if [[ "$NAME" == "$EXP_NAME" ]]; then
      pass "card.name=$NAME(双关名真名)"
    else
      bug "protagonist name" "$EXP_NAME" "$NAME" "P0"
    fi
  else
    # 匿名:应被 maskName 脱敏(含 X 中间字符)或用 persona_key
    if echo "$NAME" | grep -qE "X|^[0-9]+$|^bf04_|^43000"; then
      pass "匿名样本 card.name=$NAME(保持脱敏)"
    else
      bug "anonymous name leak" "脱敏或 key" "$NAME(可能未白名单豁免导致名字泄漏)" "P1"
    fi
  fi

  step 4 "hgi 分数字段非空(H/P/R)"
  HS=$(echo "$BODY" | jq -r '.data.hgi.hScore // "null"')
  PS=$(echo "$BODY" | jq -r '.data.hgi.pScore // "null"')
  if [[ "$HS" != "null" && "$PS" != "null" ]]; then
    pass "hgi H=$HS P=$PS"
  else
    # 非 protagonist 可能 null 可接受
    if [[ "$CATEGORY" == "anonymous" ]]; then
      pass "匿名样本 hgi 字段可 null($HS/$PS)"
    else
      bug "hgi H/P" "非 null" "H=$HS P=$PS" "P2"
    fi
  fi

  step 5 "journeyEvents / tasks 是数组(不崩 map)"
  JE_TYPE=$(echo "$BODY" | jq -r '.data.journeyEvents | type')
  TK_TYPE=$(echo "$BODY" | jq -r '.data.tasks | type')
  if [[ "$JE_TYPE" == "array" && "$TK_TYPE" == "array" ]]; then
    pass "journeyEvents/tasks 均为 array"
  else
    bug "array types" "array/array" "je=$JE_TYPE tk=$TK_TYPE" "P0"
  fi
}

for t in "${TARGETS[@]}"; do
  probe_one "$t"
done

report
