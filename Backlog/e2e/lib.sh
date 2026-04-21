#!/usr/bin/env bash
# E2E 测试共享库 — persona 生命周期脚本 source 本文件
# 提供：login / assert_get / assert_post / post_action / phase / step / bug / report

set -uo pipefail

BACKEND_BASE="${BACKEND_BASE:-http://localhost:8080}"
API_PREFIX="${API_PREFIX:-/api/v1}"

: "${BUG_LOG:?BUG_LOG must be set by caller}"
: "${LEDGER:?LEDGER must be set by caller}"

PHASE_NAME=""
STEP_INDEX=0
PASS_COUNT=0
FAIL_COUNT=0
CURRENT_TOKEN=""
_last_http=""

phase() {
  PHASE_NAME="$1"
  echo ""
  echo "========== Phase ${PHASE_NAME} =========="
}

step() {
  STEP_INDEX="$1"
  local desc="$2"
  echo ""
  echo "  [Step ${STEP_INDEX}] ${desc}"
}

bug() {
  local where="$1" expected="$2" actual="$3" severity="${4:-P1}"
  local ts; ts=$(date +%Y-%m-%dT%H:%M:%S)
  local esc_actual; esc_actual=$(echo "$actual" | tr -d '\n' | sed 's/,/;/g' | cut -c1-300)
  local esc_expected; esc_expected=$(echo "$expected" | tr -d '\n' | sed 's/,/;/g' | cut -c1-200)
  echo "${ts},${SCRIPT_TAG:-unknown},${PHASE_NAME},${STEP_INDEX},${where},${esc_expected},${esc_actual},${severity}" >> "$BUG_LOG"
  echo "    ❌ BUG(${severity}): ${where} | expected=${esc_expected} | actual=${esc_actual}"
  FAIL_COUNT=$((FAIL_COUNT + 1))
}

pass() {
  local msg="$1"
  echo "    ✅ ${msg}"
  PASS_COUNT=$((PASS_COUNT + 1))
}

# warn — 软断言（业务期望值/评分区间）：记录但不增 FAIL，不阻断持续集成
# 对应 Batch C 分层：clinically expected vs technically required
WARN_COUNT=0
warn() {
  local where="$1" expected="$2" actual="$3"
  local ts; ts=$(date +%Y-%m-%dT%H:%M:%S)
  local esc_actual; esc_actual=$(echo "$actual" | tr -d '\n' | sed 's/,/;/g' | cut -c1-300)
  local esc_expected; esc_expected=$(echo "$expected" | tr -d '\n' | sed 's/,/;/g' | cut -c1-200)
  echo "${ts},${SCRIPT_TAG:-unknown},${PHASE_NAME},${STEP_INDEX},${where},${esc_expected},${esc_actual},WARN" >> "$BUG_LOG"
  echo "    ⚠️  WARN: ${where} | expected=${esc_expected} | actual=${esc_actual}"
  WARN_COUNT=$((WARN_COUNT + 1))
}

# assert_get_soft — 软断言版 assert_get；值不匹配记 WARN 而非 BUG
assert_get_soft() {
  local path="$1" token="$2" jq_filter="$3" expected="$4"
  local raw code body
  raw=$(_http GET "$path" "$token")
  code=$(_http_code "$raw")
  body=$(_http_body "$raw")
  if [[ ! "$code" =~ ^2 ]]; then
    bug "GET ${path}" "HTTP 2xx" "HTTP ${code}: ${body:0:200}" "$(severity_for_http "$code")"
    return
  fi
  local actual
  actual=$(echo "$body" | jq -r "$jq_filter" 2>/dev/null || echo "jq-parse-fail")
  if [[ "$actual" == "$expected" ]]; then
    pass "GET ${path} ${jq_filter} = ${expected}"
  else
    warn "GET ${path} ${jq_filter}" "$expected" "$actual"
  fi
}

# login <phone> <password> → token 到 stdout；失败 → 空串，append bug 不 abort
login() {
  local phone="$1" password="$2"
  local resp
  resp=$(curl -sS --max-time 5 -X POST "${BACKEND_BASE}${API_PREFIX}/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"phone\":\"${phone}\",\"password\":\"${password}\"}" 2>&1 || echo '{"code":-1,"msg":"curl-fail"}')
  local token
  token=$(echo "$resp" | python3 -c "import sys,json
try:
    d=json.load(sys.stdin)
    print((d.get('data') or {}).get('accessToken',''))
except: pass" 2>/dev/null)
  if [[ -z "$token" ]]; then
    bug "login ${phone}" "accessToken 非空" "$resp" "P0"
  fi
  echo "$token"
}

# _http <METHOD> <PATH> <TOKEN> [BODY]  → stdout 第一行是 HTTP code，后续是 body
# 调用方用 split_http 拆：eval $(_http ...) 不好用，改用 head/tail
_http() {
  local method="$1" path="$2" token="$3" body="${4:-}"
  local url="${BACKEND_BASE}${API_PREFIX}${path}"
  local tmpfile; tmpfile=$(mktemp)
  local code
  if [[ -n "$body" ]]; then
    code=$(curl -sS -o "$tmpfile" -w "%{http_code}" --max-time 10 \
      -X "$method" "$url" \
      -H "Authorization: Bearer ${token}" \
      -H 'Content-Type: application/json' \
      -d "$body" 2>/dev/null || echo "000")
  else
    code=$(curl -sS -o "$tmpfile" -w "%{http_code}" --max-time 10 \
      -X "$method" "$url" \
      -H "Authorization: Bearer ${token}" 2>/dev/null || echo "000")
  fi
  # 第一行 code，后续 body
  echo "$code"
  cat "$tmpfile"
  rm -f "$tmpfile"
}

# 辅助：从 _http 输出里拆 code / body
_http_code() { echo "$1" | head -1; }
_http_body() { echo "$1" | tail -n +2; }

# severity_for_http <http_code>
severity_for_http() {
  local code="$1"
  if [[ "$code" =~ ^5 ]]; then echo "P0"
  elif [[ "$code" =~ ^4 ]]; then echo "P1"
  else echo "P1"
  fi
}

# assert_get <path> <token> <jq_filter> <expected>
assert_get() {
  local path="$1" token="$2" jq_filter="$3" expected="$4"
  local raw code body
  raw=$(_http GET "$path" "$token")
  code=$(_http_code "$raw")
  body=$(_http_body "$raw")
  if [[ ! "$code" =~ ^2 ]]; then
    bug "GET ${path}" "HTTP 2xx" "HTTP ${code}: ${body:0:200}" "$(severity_for_http "$code")"
    return
  fi
  local actual
  actual=$(echo "$body" | jq -r "$jq_filter" 2>/dev/null || echo "jq-parse-fail")
  if [[ "$actual" == "$expected" ]]; then
    pass "GET ${path} ${jq_filter} = ${expected}"
  else
    bug "GET ${path} ${jq_filter}" "$expected" "$actual" "P1"
  fi
}

# assert_get_contains <path> <token> <substring>
assert_get_contains() {
  local path="$1" token="$2" substring="$3"
  local raw code body
  raw=$(_http GET "$path" "$token")
  code=$(_http_code "$raw")
  body=$(_http_body "$raw")
  if [[ ! "$code" =~ ^2 ]]; then
    bug "GET ${path}" "HTTP 2xx" "HTTP ${code}: ${body:0:200}" "$(severity_for_http "$code")"
    return
  fi
  if echo "$body" | grep -qF "$substring"; then
    pass "GET ${path} contains '${substring}'"
  else
    bug "GET ${path} contains" "$substring" "${body:0:300}" "P1"
  fi
}

# assert_post <path> <token> <body> <jq_filter> <expected>
assert_post() {
  local path="$1" token="$2" req_body="$3" jq_filter="$4" expected="$5"
  local raw code body
  raw=$(_http POST "$path" "$token" "$req_body")
  code=$(_http_code "$raw")
  body=$(_http_body "$raw")
  if [[ ! "$code" =~ ^2 ]]; then
    bug "POST ${path}" "HTTP 2xx" "HTTP ${code}: ${body:0:200}" "$(severity_for_http "$code")"
    return
  fi
  local actual
  actual=$(echo "$body" | jq -r "$jq_filter" 2>/dev/null || echo "jq-parse-fail")
  if [[ "$actual" == "$expected" ]]; then
    pass "POST ${path} ${jq_filter} = ${expected}"
  else
    bug "POST ${path} ${jq_filter}" "$expected" "$actual" "P1"
  fi
}

# post_action <path> <token> <body>  — 仅断言 HTTP 2xx，不校验字段；返回 body 到 stdout
post_action() {
  local path="$1" token="$2" req_body="$3"
  local raw code body
  raw=$(_http POST "$path" "$token" "$req_body")
  code=$(_http_code "$raw")
  body=$(_http_body "$raw")
  if [[ ! "$code" =~ ^2 ]]; then
    bug "POST ${path} (action)" "HTTP 2xx" "HTTP ${code}: ${body:0:200}" "$(severity_for_http "$code")"
    echo ""
    return
  fi
  pass "POST ${path} (action) HTTP ${code}"
  echo "$body"
}

report() {
  # 子 shell 会吞掉计数器，所以直接从 BUG_LOG 文件数行算真实 FAIL
  local real_fail=0
  if [[ -f "$BUG_LOG" ]]; then
    real_fail=$(($(wc -l < "$BUG_LOG") - 1))  # 减去表头
    [[ $real_fail -lt 0 ]] && real_fail=0
  fi
  echo ""
  echo "========== E2E Report =========="
  echo "  Script    : ${SCRIPT_TAG:-unknown}"
  echo "  Phase末尾 : ${PHASE_NAME:-N/A}"
  local real_warn=0
  if [[ -f "$BUG_LOG" ]]; then
    real_warn=$(grep -c ',WARN$' "$BUG_LOG" 2>/dev/null || echo 0)
  fi
  echo "  FAIL      : ${real_fail} (从 BUG_LOG 统计)"
  echo "  WARN      : ${real_warn} (软断言)"
  echo "  Bug log   : ${BUG_LOG}"
  echo ""
  if [[ $real_fail -gt 0 ]]; then
    echo "  Bug 摘要（最多 30 条）："
    tail -30 "$BUG_LOG" | awk -F, '{printf "    [%s] %s step=%s: %s\n", $8, $3, $4, $5}'
  fi
}
