#!/usr/bin/env bash
# cross-workflow Phase 1 — 8 persona × 家医工作流审计
# 核心：查每 persona 的 pathway+gap 现状，和家医端能看到的任务做对账
# 不编业务规则，纯 API 发现 + diff
set -uo pipefail
SDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="${SDIR}/cross-workflow-1-result-$(date +%Y%m%d-%H%M%S).md"
BASE=http://localhost:8080/api/v1

ADMIN=$(curl -s -X POST $BASE/auth/login -H "Content-Type: application/json" -d '{"phone":"13900139000","password":"admin123"}' | jq -r '.data.accessToken')
DOC=$(curl -s -X POST $BASE/auth/login -H "Content-Type: application/json" -d '{"phone":"13700137000","password":"doctor123"}' | jq -r '.data.accessToken')
AH="Authorization: Bearer $ADMIN"
DH="Authorization: Bearer $DOC"

echo "# Phase 1 家医工作流审计 $(date '+%F %T')" > "$OUT"
echo "" >> "$OUT"
echo "家医：doc_main 张建国 (13700137000) · 签约 39 人 · 团队 4 人" >> "$OUT"
echo "" >> "$OUT"

# 先拉家医端全量任务与 gap（一次性，后续按 patientName filter）
curl -s -H "$DH" "$BASE/doctor/tasks?size=200" > /tmp/d_tasks
curl -s -H "$DH" "$BASE/doctor/care-gaps?size=200" > /tmp/d_gaps
curl -s -H "$DH" "$BASE/doctor/tasks/priority" > /tmp/d_prio
curl -s -H "$DH" "$BASE/doctor/notifications" > /tmp/d_notif
curl -s -H "$DH" "$BASE/doctor/kpi/scores" > /tmp/d_kpi

TASK_CNT=$(jq -r '(.data.totalElements // (.data|length) // 0)' /tmp/d_tasks)
GAP_CNT=$(jq -r '(.data.totalElements // (.data|length) // 0)' /tmp/d_gaps)
PRIO_CNT=$(jq -r '(.data|length)' /tmp/d_prio)
NOTIF_CNT=$(jq -r '(.data|length)' /tmp/d_notif)

echo "## 家医端全局快照" >> "$OUT"
echo "" >> "$OUT"
echo "| 项 | 值 |" >> "$OUT"
echo "|---|---|" >> "$OUT"
echo "| /doctor/tasks 总数 | $TASK_CNT |" >> "$OUT"
echo "| /doctor/care-gaps 总数 | $GAP_CNT |" >> "$OUT"
echo "| /doctor/tasks/priority | $PRIO_CNT |" >> "$OUT"
echo "| /doctor/notifications | $NOTIF_CNT |" >> "$OUT"
KPI_TOTAL=$(jq -r '.data.totalScore // .data.total // "?"' /tmp/d_kpi 2>/dev/null)
echo "| /doctor/kpi/scores totalScore | $KPI_TOTAL |" >> "$OUT"
echo "" >> "$OUT"

# 8 persona 清单
PERSONAS=$(jq -r '.personas | keys[]' "$SDIR/expected_profiles.json")

echo "## 8 Persona 对账表" >> "$OUT"
echo "" >> "$OUT"
echo "| # | persona | 疾病 | 期望层 | 实际层 | 实际gap | admin pathway | 家医能看到任务数 | 家医能看到gap数 | KPI |" >> "$OUT"
echo "|---|---|---|---|---|---|---|---|---|---|" >> "$OUT"

IDX=0
for P in $PERSONAS; do
  IDX=$((IDX+1))
  # 期望
  EXP_LAYER=$(jq -r ".personas.\"$P\".expected_layer // \"?\"" "$SDIR/expected_profiles.json")
  DISEASES=$(jq -r ".personas.\"$P\".diseases // [] | join(\",\")" "$SDIR/expected_profiles.json")

  # 管理端查 score
  curl -s -H "$AH" "$BASE/health/$P/score-explain" > /tmp/s
  ACT_L=$(jq -r '.data.populationLayer // "?"' /tmp/s)
  # 管理端查 gap
  curl -s -X POST -H "$AH" -H "Content-Type: application/json" "$BASE/admin/caregap/$P/evaluate" -d '{}' > /tmp/g
  ACT_G=$(jq -r '(.data.eligible_gaps // .data // []) | length' /tmp/g)
  # 管理端查 pathway
  curl -s -H "$AH" "$BASE/admin/pathway/$P/enrollments" > /tmp/pw
  PW=$(jq -r '(.data // .) | if type=="array" then (map(.pathwayCode) | join(",")) else "" end' /tmp/pw 2>/dev/null)

  # 家医端 task/gap 按 patient 过滤（全量里 filter）
  # 获取 persona 中文名（从 residents 里）
  NAME=$(curl -s -H "$DH" "$BASE/doctor/patients/$P" | jq -r '.data.name // ""')

  # 家医任务里找属于该 persona 的（用 personaKey 或 patientName 匹配）
  DTASK=$(jq --arg k "$P" --arg n "$NAME" '.data.content // .data // [] | map(select(((.personaKey // "")==$k) or ((.patientName // "")==$n) or ((.patientKey // "")==$k))) | length' /tmp/d_tasks 2>/dev/null)
  DGAP=$(jq --arg k "$P" --arg n "$NAME" '.data.content // .data // [] | map(select(((.personaKey // "")==$k) or ((.patientName // "")==$n) or ((.patientKey // "")==$k))) | length' /tmp/d_gaps 2>/dev/null)

  # 家医 KPI 里找此 persona（如果可以细分）
  PKPI=$(jq --arg k "$P" --arg n "$NAME" '.data.items // .data // [] | map(select(((.personaKey // "")==$k) or ((.patientName // "")==$n))) | length' /tmp/d_kpi 2>/dev/null)

  echo "| $IDX | $P ($NAME) | $DISEASES | $EXP_LAYER | $ACT_L | $ACT_G | ${PW:-<empty>} | $DTASK | $DGAP | $PKPI |" >> "$OUT"
done

echo "" >> "$OUT"
echo "## 立即发现" >> "$OUT"
echo "" >> "$OUT"
echo "### 数据可见性" >> "$OUT"
{
  echo "- 家医端 /doctor/tasks 总数 = $TASK_CNT"
  echo "- 家医端 /doctor/care-gaps 总数 = $GAP_CNT"
  echo "- 管理端对 8 persona 能查出 gap，家医端按 persona filter 结果 见上表"
} >> "$OUT"

echo "" >> "$OUT"
echo "### priority 任务快照（家医今日优先级）" >> "$OUT"
jq -r '.data[:5][] | "- \(.patientName // .patientKey // "?") · \(.taskType // "?") · due=\(.dueDate // "?") · \(.diseaseName // "?") · \(.reason // "?")"' /tmp/d_prio >> "$OUT"

echo "" >> "$OUT"
echo "### notifications（家医今日通知）" >> "$OUT"
jq -r '.data[:5][] | "- \(.patientName // "?") · \(.type) · \(.title) · \(.createdAt // .time // "?")"' /tmp/d_notif >> "$OUT"

echo ""
echo "==== 审计完成 ===="
echo "报告: $OUT"
echo ""
cat "$OUT"
