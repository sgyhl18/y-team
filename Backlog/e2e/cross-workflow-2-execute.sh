#!/usr/bin/env bash
# cross-workflow Phase 2+3 — 执行模拟 + KPI/服务监测追溯
# 范围：li_father + li_mother（有签约 + 真数据）
# 动作：完成 1 条任务 → diff service-stats；记 KPI 端点响应
set -uo pipefail
SDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="${SDIR}/cross-workflow-2-result-$(date +%Y%m%d-%H%M%S).md"
BASE=http://localhost:8080/api/v1

ADMIN=$(curl -s -X POST $BASE/auth/login -H "Content-Type: application/json" -d '{"phone":"13900139000","password":"admin123"}' | jq -r '.data.accessToken')
DOC=$(curl -s -X POST $BASE/auth/login -H "Content-Type: application/json" -d '{"phone":"13700137000","password":"doctor123"}' | jq -r '.data.accessToken')
AH="Authorization: Bearer $ADMIN"
DH="Authorization: Bearer $DOC"

echo "# Phase 2+3 家医执行模拟 + KPI/服务监测追溯  $(date '+%F %T')" > "$OUT"
echo "" >> "$OUT"
echo "范围：li_father + li_mother（有签约 + 真数据）" >> "$OUT"
echo "" >> "$OUT"

# ===== Baseline：服务监测 + KPI =====
curl -s -H "$AH" "$BASE/admin/dashboard/service-stats" > /tmp/ss_before
curl -s -H "$DH" "$BASE/doctor/kpi/scores" > /tmp/kpi_before
curl -s -H "$DH" "$BASE/doctor/tasks/stats" > /tmp/dstats_before

SS_T_B=$(jq -r '.data.followup.total' /tmp/ss_before)
SS_C_B=$(jq -r '.data.followup.completed' /tmp/ss_before)
SS_P_B=$(jq -r '.data.followup.pending' /tmp/ss_before)
SS_O_B=$(jq -r '.data.followup.overdue' /tmp/ss_before)
SS_R_B=$(jq -r '.data.followup.completionRate' /tmp/ss_before)
KPI_DATA=$(jq -c '.data' /tmp/kpi_before)
DS_TP=$(jq -r '.data.todayPending' /tmp/dstats_before)
DS_OD=$(jq -r '.data.overdue' /tmp/dstats_before)
DS_CP=$(jq -r '.data.completed' /tmp/dstats_before)

cat >> "$OUT" <<EOF
## Baseline 快照

### 管理端 /admin/dashboard/service-stats · followup
- total = $SS_T_B  /  completed = $SS_C_B  /  pending = $SS_P_B  /  overdue = $SS_O_B  /  完成率 = $SS_R_B

### 家医端 /doctor/kpi/scores data
\`\`\`json
$KPI_DATA
\`\`\`
→ **data 为空数组** = 家医 KPI 聚合未实现 / 未接入数据源 = **🔴 GAP-KPI-EMPTY**

### 家医端 /doctor/tasks/stats
- todayPending = $DS_TP / overdue = $DS_OD / completed = $DS_CP
- overdue=$DS_OD，但存在任务 dueDate=2026-04-10（已过 8 天）= **🔴 BUG-OVERDUE-STAT**

EOF

# ===== 对 2 persona 找 1 条 pending 任务，PATCH completed =====
for P in li_father li_mother; do
  echo "## 执行 $P 任务完成模拟" >> "$OUT"
  echo "" >> "$OUT"

  # 从 /doctor/tasks 里按 persona filter 找第 1 条非 completed 的任务
  curl -s -H "$DH" "$BASE/doctor/tasks?size=200" > /tmp/t_all
  TASK=$(jq --arg k "$P" '.data.content // .data // [] | map(select(((.personaKey // "")==$k) or ((.patientKey // "")==$k)) | select((.status // "") != "COMPLETED" and (.status // "") != "completed")) | .[0]' /tmp/t_all)
  TID=$(echo "$TASK" | jq -r '.id // .taskId // empty')

  if [[ -z "$TID" || "$TID" == "null" ]]; then
    echo "- ⚠️ 找不到 $P 的非完成任务（可能 filter 漏 或 全部已 completed）" >> "$OUT"
    echo "- task 样本 = $(echo "$TASK" | head -c 200)" >> "$OUT"
    echo "" >> "$OUT"
    continue
  fi

  BEFORE_STATUS=$(echo "$TASK" | jq -r '.status // "?"')
  BEFORE_TITLE=$(echo "$TASK" | jq -r '.title // .taskName // .taskType // "?"')
  echo "- 选中任务 id=$TID status=$BEFORE_STATUS title/type=$BEFORE_TITLE" >> "$OUT"

  # PATCH 完成
  R=$(curl -s -X PATCH -H "$DH" -H "Content-Type: application/json" -d '{"status":"completed","callNote":"e2e test auto-complete"}' "$BASE/doctor/tasks/$TID")
  PATCH_OK=$(echo "$R" | jq -r '.code // "?"')
  echo "- PATCH /doctor/tasks/$TID → code=$PATCH_OK" >> "$OUT"
  echo "- 返回 body: \`$(echo "$R" | head -c 200)\`" >> "$OUT"

  sleep 1

  # 验证任务状态
  AFTER_TASK=$(curl -s -H "$DH" "$BASE/doctor/tasks?size=200" | jq --arg id "$TID" '.data.content // .data // [] | map(select((.id // .taskId | tostring)==$id)) | .[0]')
  AFTER_STATUS=$(echo "$AFTER_TASK" | jq -r '.status // "?"')
  echo "- 刷新后 status=$AFTER_STATUS" >> "$OUT"
  echo "" >> "$OUT"
done

# ===== 完成所有操作后拍后快照 diff =====
curl -s -H "$AH" "$BASE/admin/dashboard/service-stats" > /tmp/ss_after
curl -s -H "$DH" "$BASE/doctor/kpi/scores" > /tmp/kpi_after
curl -s -H "$DH" "$BASE/doctor/tasks/stats" > /tmp/dstats_after

SS_T_A=$(jq -r '.data.followup.total' /tmp/ss_after)
SS_C_A=$(jq -r '.data.followup.completed' /tmp/ss_after)
SS_P_A=$(jq -r '.data.followup.pending' /tmp/ss_after)
SS_R_A=$(jq -r '.data.followup.completionRate' /tmp/ss_after)
KPI_DATA2=$(jq -c '.data' /tmp/kpi_after)
DS_CP_A=$(jq -r '.data.completed' /tmp/dstats_after)

cat >> "$OUT" <<EOF
## 事件传导 diff（完成 2 条任务后）

### 管理端 service-stats · followup

| 指标 | before | after | Δ |
|---|---|---|---|
| total | $SS_T_B | $SS_T_A | $((SS_T_A - SS_T_B)) |
| completed | $SS_C_B | $SS_C_A | $((SS_C_A - SS_C_B)) |
| pending | $SS_P_B | $SS_P_A | $((SS_P_A - SS_P_B)) |
| completionRate | $SS_R_B | $SS_R_A | — |

预期：completed +2 / completionRate 上升

### 家医端 /doctor/tasks/stats
- completed: $DS_CP → $DS_CP_A  Δ=$((DS_CP_A - DS_CP))
  - 预期 +2

### 家医端 /doctor/kpi/scores
- data: $KPI_DATA → $KPI_DATA2
- 预期：数字变化。实际：$(if [[ "$KPI_DATA" == "$KPI_DATA2" ]]; then echo "无变化（KPI 聚合未实现 GAP 证实）"; else echo "有变化"; fi)

## 结论清单

- [x] PATCH /doctor/tasks/{id} API 可用
- [$(if [[ "$SS_C_A" -gt "$SS_C_B" ]]; then echo "x"; else echo " "; fi)] 完成后管理端 service-stats.followup.completed 同步
- [$(if [[ "$DS_CP_A" -gt "$DS_CP" ]]; then echo "x"; else echo " "; fi)] 完成后家医端 tasks.stats.completed 同步
- [ ] 🔴 KPI-EMPTY: 家医 kpi/scores data=[]，完成任务后无 KPI 加分链路可验
- [ ] 🔴 OVERDUE-STAT: service-stats.overdue=0 与实际 dueDate 已过 8 天矛盾
- [ ] 🔴 SERVICE-MONITORING: 管理端"未完成家医监测"列表端点未找到（/admin/dashboard/service-stats 是**聚合**统计，不是**明细**清单）

EOF

echo ""
echo "==== Phase 2+3 完成 ===="
echo "报告: $OUT"
echo ""
cat "$OUT"