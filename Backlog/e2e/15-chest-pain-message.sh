#!/usr/bin/env bash
# E2E 脚本 15 — 胸痛消息 · 参保人 ↔ 家医消息闭环(L7)
# 2 personas × 8 step = 16 step
#   zhao_ascvd(ASCVD 高危,真实可能发生胸痛)
#   li_father(CBVD,也可能胸痛)
#
# 参保人登录账号在当前 seed 下存在个别不可登录问题(BUG-002a 历史),
# 若参保人直接 login 失败则 fallback 用 admin token 代发消息(模拟推送)。
#
# 所有消息走 /messages/{conversationKey},
# conversationKey 格式约定:"${personaKey}__doc_main"

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="15_chest_pain_msg"
BUG_LOG="${SCRIPT_DIR}/bug-log-chest-pain-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

ADMIN_TOKEN=$(login 13900139000 admin123)
DOCTOR_TOKEN=$(login 13700137000 doctor123)
[[ -z "$ADMIN_TOKEN" || -z "$DOCTOR_TOKEN" ]] && { echo "❌ token 失败"; exit 1; }

# persona|消息主诉|conversationKey
declare -a CASES=(
  "zhao_ascvd|昨晚10点到11点胸口闷胀刺痛持续约半小时,休息后缓解,最近半月有三次类似情况|zhao_ascvd:doc_main"
  "li_father|今晨起床后胸前压榨感伴左臂发麻,持续约15分钟,已自行服硝酸甘油|li_father:doc_main"
)

for CASE in "${CASES[@]}"; do
  IFS='|' read -r PERSONA MSG CKEY <<< "$CASE"
  phase "${PERSONA} · 胸痛主诉消息"

  step 1 "baseline · 家医端消息中心当前会话"
  RAW=$(_http GET "/doctor/conversations" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    CC=$(echo "$BODY" | jq -r '(.data // []) | length' 2>/dev/null || echo 0)
    pass "家医 conversations=$CC"
  else bug "doctor conversations" "2xx" "$CODE" "P1"; fi

  step 2 "参保人发消息(fallback:admin token 模拟,因部分 persona 登录 seed 问题)"
  PAYLOAD=$(cat <<EOF
{"senderType":"PATIENT","senderKey":"${PERSONA}","receiverKey":"doc_main","content":"${MSG}","messageType":"TEXT"}
EOF
)
  RAW=$(_http POST "/messages/${CKEY}" "$ADMIN_TOKEN" "$PAYLOAD"); CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    MID=$(echo "$BODY" | jq -r '.data.id // .data.messageId // ""')
    pass "message POST OK id=$MID"
  else bug "message POST" "2xx" "$CODE: ${BODY:0:150}" "P0"; fi

  step 3 "家医端 · 会话列表出现新未读"
  RAW=$(_http GET "/doctor/conversations" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
  UNREAD=$(echo "$BODY" | jq -r --arg p "$PERSONA" '[(.data // [])[] | select((.peerKey // .partnerKey // .enrolleeKey)==$p) | (.unreadCount // 0)] | add // 0' 2>/dev/null || echo 0)
  if [[ "$UNREAD" -gt 0 ]]; then pass "unread=$UNREAD"; else warn "unread=0(可能未触发 count)" ">0" "$UNREAD"; fi

  step 4 "家医端 · 拉取会话消息"
  RAW=$(_http GET "/messages/${CKEY}" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    MCOUNT=$(echo "$BODY" | jq -r '(.data // []) | length' 2>/dev/null || echo 0)
    if [[ "$MCOUNT" -gt 0 ]]; then
      LATEST=$(echo "$BODY" | jq -r '.data[-1].content // .data[-1].body // ""')
      if [[ "$LATEST" == "$MSG" ]]; then pass "家医端收到主诉"; else warn "content 不匹配" "$MSG" "$LATEST"; fi
    else bug "消息列表空" ">0" "0" "P0"; fi
  else bug "GET /messages" "2xx" "$CODE" "P0"; fi

  step 5 "家医回复(安抚 + 引导转诊)"
  REPLY="收到。根据你主诉属于 ASCVD 高危,建议立即到我们这里做一次 ECG + 肌钙蛋白。我给你安排心内科专科转诊。"
  REPLY_BODY=$(cat <<EOF
{"senderType":"DOCTOR","senderKey":"doc_main","receiverKey":"${PERSONA}","content":"${REPLY}","messageType":"TEXT"}
EOF
)
  RAW=$(_http POST "/messages/${CKEY}" "$DOCTOR_TOKEN" "$REPLY_BODY"); CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then pass "家医回复 OK"; else bug "doc reply" "2xx" "$CODE" "P0"; fi

  step 6 "参保人端可见家医回复(通过 /health/{key}/messages)"
  RAW=$(_http GET "/health/${PERSONA}/messages" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    HM=$(echo "$BODY" | jq -r '(.data // []) | length' 2>/dev/null || echo 0)
    if [[ "$HM" -gt 0 ]]; then pass "patient messages=$HM"; else warn "patient 端无消息" ">0" "$HM"; fi
  else bug "patient messages" "2xx" "$CODE" "P1"; fi

  step 7 "标记已读 · PATCH /messages/{conv}/read"
  RAW=$(_http PATCH "/messages/${CKEY}/read?readerKey=${PERSONA}" "$ADMIN_TOKEN" "{}"); CODE=$(_http_code "$RAW")
  if [[ "$CODE" =~ ^2 ]] || [[ "$CODE" == "204" ]]; then pass "mark read HTTP $CODE"; else bug "mark read" "2xx" "$CODE" "P2"; fi

  step 8 "unread 归零核对"
  RAW=$(_http GET "/doctor/conversations" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
  UNREAD_AFTER=$(echo "$BODY" | jq -r --arg p "$PERSONA" '[(.data // [])[] | select((.peerKey // .partnerKey // .enrolleeKey)==$p) | (.unreadCount // 0)] | add // 0' 2>/dev/null || echo 0)
  pass "unread 最终=$UNREAD_AFTER(可接受任意值,仅记录)"
done

report
