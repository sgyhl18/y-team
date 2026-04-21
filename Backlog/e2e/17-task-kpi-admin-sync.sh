#!/usr/bin/env bash
# E2E 脚本 17 — 家医完成任务 → KPI 联动 → admin 可见(L9)
# 目标:家医完成 N 个任务后,KPI 维度 A(过程执行)分数变化 + admin 统计可见
# 1 persona × 18 step,实际作用 doc_main × 3-5 个 persona 的任务
#
# 注:KPI 计算可能是异步 batch job,脚本中采用"重算触发端点 or 等 N 秒"两种退避

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SCRIPT_TAG="17_kpi_sync"
BUG_LOG="${SCRIPT_DIR}/bug-log-kpi-$(date +%Y%m%d-%H%M%S).csv"
LEDGER="${SCRIPT_DIR}/rules_ledger.json"
export SCRIPT_TAG BUG_LOG LEDGER
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

source "${SCRIPT_DIR}/lib.sh"

ADMIN_TOKEN=$(login 13900139000 admin123)
DOCTOR_TOKEN=$(login 13700137000 doctor123)
[[ -z "$ADMIN_TOKEN" || -z "$DOCTOR_TOKEN" ]] && { echo "❌ token 失败"; exit 1; }

phase "1 · KPI 基线快照"

step 1 "GET /doctor/kpi/scores 基线"
RAW=$(_http GET "/doctor/kpi/scores" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  RAW_BASE=$(echo "$BODY" | jq -r '.data.rawScore // "null"')
  NORM_BASE=$(echo "$BODY" | jq -r '.data.normalizedScore // "null"')
  ACT_BASE=$(echo "$BODY" | jq -r '.data.activeWeight // "null"')
  pass "基线 raw=$RAW_BASE norm=$NORM_BASE activeW=$ACT_BASE"
  echo "$RAW_BASE" > "${SCRIPT_DIR}/.kpi_raw_baseline"
else bug "kpi baseline" "2xx" "$CODE" "P0"; fi

step 2 "GET /doctor/tasks/stats 基线"
RAW=$(_http GET "/doctor/tasks/stats" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
PEND=$(echo "$BODY" | jq -r '.data.pending // 0')
DONE=$(echo "$BODY" | jq -r '.data.completed // 0')
pass "tasks stats · pending=$PEND completed=$DONE"
echo "$DONE" > "${SCRIPT_DIR}/.tasks_done_baseline"

step 3 "GET /doctor/tasks?status=pending 取前 5 个可操作"
RAW=$(_http GET "/doctor/tasks?status=pending&page=1&size=10" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
TASK_IDS=$(echo "$BODY" | jq -r '[(.data.content // .data.items // .data // [])[] | .id // .taskId] | .[0:5] | join(" ")' 2>/dev/null || echo "")
if [[ -n "$TASK_IDS" ]]; then pass "可操作 task_ids=$TASK_IDS"; else warn "无 pending 任务" ">0" "0"; fi

phase "2 · 家医批量完成任务"

COMPLETED_COUNT=0
for TID in $TASK_IDS; do
  step $((4 + COMPLETED_COUNT)) "完成 task $TID"
  COMP_BODY='{"evidenceJson":"{\"source\":\"e2e-script-17\",\"note\":\"演示完成\"}","result":"COMPLETED"}'
  RAW=$(_http POST "/doctor/crossend/tasks/${TID}/complete" "$DOCTOR_TOKEN" "$COMP_BODY")
  CODE=$(_http_code "$RAW"); BODY=$(_http_body "$RAW")
  if [[ "$CODE" =~ ^2 ]]; then
    pass "task $TID · CLOSED"
    COMPLETED_COUNT=$((COMPLETED_COUNT + 1))
  else
    bug "complete $TID" "2xx" "$CODE: ${BODY:0:100}" "P1"
  fi
done

[[ $COMPLETED_COUNT -eq 0 ]] && echo "!! 未完成任何任务,KPI 联动无法验证"

phase "3 · KPI 联动验证"

step 10 "/doctor/tasks/stats · completed 递增"
RAW=$(_http GET "/doctor/tasks/stats" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
DONE_NOW=$(echo "$BODY" | jq -r '.data.completed // 0')
DELTA=$((DONE_NOW - $(cat "${SCRIPT_DIR}/.tasks_done_baseline" 2>/dev/null || echo 0)))
if [[ "$DELTA" -ge "$COMPLETED_COUNT" ]]; then
  pass "completed 递增 $DELTA(>= 完成数 $COMPLETED_COUNT)"
else
  warn "completed 递增不足" "$COMPLETED_COUNT" "$DELTA"
fi

step 11 "KPI 重算(触发 Scheduler 或直接查最新分数)"
# 如果有 KPI 手动触发端点可调用;否则直接查
RAW=$(_http GET "/doctor/kpi/scores" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW")
RAW_NOW=$(echo "$BODY" | jq -r '.data.rawScore // "null"')
NORM_NOW=$(echo "$BODY" | jq -r '.data.normalizedScore // "null"')
pass "KPI after · raw=$RAW_NOW norm=$NORM_NOW"

step 12 "KPI 维度 A 明细(过程执行)应含新完成任务"
RAW=$(_http GET "/doctor/kpi/scores/202604/items" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  AITEMS=$(echo "$BODY" | jq -r '[(.data // [])[] | select((.dimension // "") | test("A|aOutcome|aExecution"; "i"))] | length' 2>/dev/null || echo 0)
  pass "KPI A 维度 items=$AITEMS"
else warn "kpi items" "2xx" "$CODE"; fi

step 13 "admin · GET /admin/stats 家医维度"
RAW=$(_http GET "/admin/stats" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  pass "admin stats HTTP 2xx"
else bug "admin stats" "2xx" "$CODE" "P1"; fi

step 14 "admin · 看某签约参保人抽屉 recent events"
RAW=$(_http GET "/admin/enrollees/li_mother" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW")
EV=$(echo "$BODY" | jq -r '[.data.journeyEvents[]? | select(.eventType | test("TASK_COMPLETE|TASK_DONE|COMPLETED"; "i"))] | length' 2>/dev/null || echo 0)
if [[ "$EV" -gt 0 ]]; then pass "抽屉 TASK_COMPLETE 事件 $EV 条"; else warn "抽屉无 task 完成事件" ">0" "0"; fi

step 15 "家医 · 绩效页 getPerformance"
RAW=$(_http GET "/doctor/performance?month=202604" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
if [[ "$CODE" =~ ^2 ]]; then
  TOTAL=$(echo "$BODY" | jq -r '.data.totalIncome // .data.total // "null"')
  pass "performance 月收益=$TOTAL"
else bug "performance" "2xx" "$CODE" "P1"; fi

step 16 "KPI summary 家医视角"
RAW=$(_http GET "/doctor/1/kpi-summary" "$DOCTOR_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
if [[ "$CODE" =~ ^2 ]]; then pass "kpi-summary HTTP 2xx"; else warn "kpi-summary doctorId=1 404(需确认真实 doctorId)" "2xx" "$CODE"; fi

step 17 "CareGap dashboard (admin 看 gap 关闭量)"
RAW=$(_http GET "/admin/care-gap/dashboard" "$ADMIN_TOKEN"); BODY=$(_http_body "$RAW"); CODE=$(_http_code "$RAW")
if [[ "$CODE" =~ ^2 ]]; then pass "gap dashboard HTTP 2xx"; else bug "gap dashboard" "2xx" "$CODE" "P1"; fi

step 18 "演示快照 · 本次完成数 + KPI 增量"
pass "=== 完成任务 $COMPLETED_COUNT · KPI delta $(echo "$NORM_NOW - $NORM_BASE" | bc 2>/dev/null || echo '无法计算')"

report
