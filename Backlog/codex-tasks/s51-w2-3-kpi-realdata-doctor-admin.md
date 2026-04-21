# S51-W2-3 · D-34 家医绩效 KPI 接口接入 + M-33 管理端团队看板 + M-02 扣分点查看

> **决策依据**: `brainstorm-decisions.md` 第三部分 M-02 + 第三部分 M-37/M-38 + question-list-v2.md D-34(A类)/M-33(A类)
> **规则文档**: `frontend/rules/12-ltc-kpi-rules.md`（KPI 算法，执行前必读）
> **执行人**: Codex
> **范围**: 后端 1 处 + 前端 3 处

---

## 1. 大白话背景

**D-34 现状问题**：家医端"我的绩效"页面（闭环率/及时率/随访质量）显示的是硬编码假数据。规则已在 `12-ltc-kpi-rules.md` 定义（b1 SOP 完成 + b2 任务响应 + b3 CARE GAP 闭环 + b4 随访质量，基础分 100 + 奖惩），后端有评分计算，但前端没有接通真实接口。

**D-34 修复目标**：前端调用 `GET /doctor/{doctorId}/kpi-summary`，展示当期/上期 KPI 分数、各维度得分明细、达标状态。

**M-33 现状问题**：管理端"KPI 团队总览"和"明细"页也是假数据，无法看出哪支家医团队本月绩效最好/最差，哪个维度在拖分。

**M-33 修复目标**：管理端调用 `GET /admin/kpi/team-overview`，展示各团队汇总分 + 维度分 + 与上月对比。

**M-02 现状问题**："查看扣分点"按钮点击无反应，即使点开也不知道扣分点的影响范围——用户不清楚这次扣分是立刻生效还是下次月度评价才影响。

**M-02 修复目标**：扣分点列表可查看，每个扣分项标注"影响下次月度评价"（根据决策：扣分**仅影响下次月度评价，不追溯已发权益**），不再给用户造成"立刻被扣"的误解。

> ⚠️ 执行前必读 `12-ltc-kpi-rules.md` 全文，KPI 各维度权重为 b1:25 / b2:30 / b3:20 / b4:15 / b5:10，不得自行修改。

---

## 2. 后端改动

### 2.1 `GET /doctor/{doctorId}/kpi-summary`（D-34，已有或新增）

```java
@GetMapping("/doctor/{doctorId}/kpi-summary")
public KpiSummaryResponse getDoctorKpiSummary(@PathVariable String doctorId) {
    // 读当期 KPI 评分（来自 kpi_scores 表，Codex 确认实际表名）
    KpiScore current = kpiScoreRepo.findCurrentByDoctorId(doctorId);
    KpiScore previous = kpiScoreRepo.findPreviousByDoctorId(doctorId);

    return KpiSummaryResponse.builder()
        .doctorId(doctorId)
        .currentPeriod(current.getPeriod())              // 如 "2026-04"
        .totalScore(current.getTotalScore())             // 基础分 + 奖扣
        .b1SopCompletion(current.getB1Score())           // 25 分基准
        .b2TaskResponse(current.getB2Score())            // 30 分基准
        .b3CareGapClosure(current.getB3Score())          // 20 分基准
        .b4FollowupQuality(current.getB4Score())         // 15 分基准
        .b5ResidentSatisfaction(current.getB5Score())    // 10 分基准
        .bonusPoints(current.getBonusPoints())
        .deductionTotal(current.getDeductionTotal())          // 扣分总分（number）
        .deductionItems(current.getDeductionItems())          // 扣分明细列表（List<DeductionItem>）
        .closureRate(current.getClosureRate())           // 闭环率 0.0-1.0
        .onTimeRate(current.getOnTimeRate())             // 及时率 0.0-1.0
        .previousTotalScore(previous != null ? previous.getTotalScore() : null)
        .build();
}
```

### 2.2 `GET /admin/kpi/team-overview`（M-33）

```java
@GetMapping("/admin/kpi/team-overview")
public List<TeamKpiSummary> getTeamKpiOverview(
    @RequestParam(defaultValue = "current") String period
) {
    // 按团队聚合 KPI 分数，period = "current" | "2026-03" 等
    return kpiScoreRepo.findTeamAggregateByPeriod(period).stream()
        .map(row -> TeamKpiSummary.builder()
            .teamId(row.getTeamId())
            .teamName(row.getTeamName())
            .memberCount(row.getMemberCount())
            .avgTotalScore(row.getAvgTotalScore())
            .avgB1(row.getAvgB1())
            .avgB2(row.getAvgB2())
            .avgB3(row.getAvgB3())
            .avgClosureRate(row.getAvgClosureRate())
            .avgOnTimeRate(row.getAvgOnTimeRate())
            // 找出平均分最低的维度（b1-b5 中相对基准权重最差的一个）
            .weakestDimension(computeWeakestDimension(row))
            .build())
        .sorted(Comparator.comparingDouble(TeamKpiSummary::getAvgTotalScore).reversed())
        .toList();
}
```

---

## 3. 前端改动

### 3.1 家医端绩效页（D-34）

定位文件：`frontend/doctor/` 中含"绩效"相关页面（Codex 定位具体文件名）

```tsx
// 替换硬编码假数据为 API 调用
const [kpiData, setKpiData] = useState<KpiSummaryData | null>(null);

useEffect(() => {
  getKpiSummary(doctorId)
    .then(setKpiData)
    .catch(() => { /* 保持 fallback 静态骨架 */ });
}, [doctorId]);
```

KPI 分数展示（**各维度权重来自 `12-ltc-kpi-rules.md`，不得硬编码其他值**）：

```tsx
const KPI_DIMENSIONS = [
  { key: 'b1SopCompletion',    label: 'SOP 完成',   weight: 25 },
  { key: 'b2TaskResponse',     label: '任务响应',   weight: 30 },
  { key: 'b3CareGapClosure',   label: 'CARE GAP 闭环', weight: 20 },
  { key: 'b4FollowupQuality',  label: '随访质量',   weight: 15 },
  { key: 'b5ResidentSatisfaction', label: '满意度',  weight: 10 },
];

{KPI_DIMENSIONS.map(dim => (
  <div key={dim.key} className="flex items-center justify-between">
    <span className="text-[9px] text-slate-400">{dim.label}（{dim.weight}分）</span>
    <span className="text-sm font-black text-white">
      {kpiData?.[dim.key as keyof KpiSummaryData] ?? '--'}
    </span>
  </div>
))}
```

与上月对比：
```tsx
{kpiData?.previousTotalScore != null && (
  <p className="text-[9px] text-slate-400">
    较上月 {kpiData.totalScore > kpiData.previousTotalScore ? '▲' : '▼'}
    {Math.abs(kpiData.totalScore - kpiData.previousTotalScore).toFixed(1)} 分
  </p>
)}
```

### 3.2 管理端 KPI 团队总览（M-33）

定位文件：管理端 KPI 相关组件（Codex 定位）

```tsx
const [teamKpis, setTeamKpis] = useState<TeamKpiSummary[]>([]);

useEffect(() => {
  getTeamKpiOverview().then(setTeamKpis).catch(() => {});
}, []);

{teamKpis.map((team, idx) => (
  <div key={team.teamId} className="flex items-center gap-3 py-2 border-b border-white/5">
    <span className="text-[10px] font-black text-slate-400 w-4">#{idx + 1}</span>
    <span className="flex-1 text-xs text-white">{team.teamName}</span>
    <span className="text-xs font-black text-white">{team.avgTotalScore.toFixed(1)}</span>
    <span className="text-[8px] text-slate-400">
      闭环 {(team.avgClosureRate * 100).toFixed(0)}%
    </span>
  </div>
))}
```

### 3.3 扣分点查看（M-02）

点击"查看扣分点"后弹出列表，每条扣分点标注影响时机：

```tsx
{/* 扣分汇总行 */}
<p className="text-[9px] text-slate-400 mb-2">
  本月累计扣分：<span className="text-red-300 font-black">{kpiData?.deductionTotal ?? 0} 分</span>
</p>
{/* 扣分明细列表（来自 deductionItems） */}
{(kpiData?.deductionItems ?? []).map(point => (
  <div key={point.id} className="flex items-start gap-2 py-2">
    <span className="text-[9px] text-red-300 font-black">-{point.points}分</span>
    <div className="flex-1">
      <p className="text-[9px] text-white">{point.reason}</p>
      <p className="text-[8px] text-amber-400 font-bold mt-0.5">
        影响下次月度评价 · 不追溯已发权益
      </p>
    </div>
  </div>
))}
```

---

## 4. api.ts 扩展

// 扣分明细条目
export interface DeductionItem {
  id: string;
  reason: string;
  points: number;
  occurredAt: string;  // ISO 8601
}

export interface KpiSummaryData {
  doctorId: string;
  currentPeriod: string;
  totalScore: number;
  b1SopCompletion: number;
  b2TaskResponse: number;
  b3CareGapClosure: number;
  b4FollowupQuality: number;
  b5ResidentSatisfaction: number;
  bonusPoints: number;
  deductionTotal: number;          // 扣分总分（number，替代原 deductionPoints: number）
  deductionItems: DeductionItem[]; // 扣分明细列表（替代原 deductionPoints 数组）
  closureRate: number;   // 0.0-1.0
  onTimeRate: number;    // 0.0-1.0
  previousTotalScore?: number;
}

export interface TeamKpiSummary {
  teamId: string;
  teamName: string;
  memberCount: number;
  avgTotalScore: number;
  avgB1: number; avgB2: number; avgB3: number;
  avgClosureRate: number;
  avgOnTimeRate: number;
  weakestDimension?: string;  // 如 "b2TaskResponse"，供管理端高亮显示
}

export const getKpiSummary = (doctorId: string): Promise<KpiSummaryData> =>
  request<KpiSummaryData>(`/doctor/${doctorId}/kpi-summary`);

export const getTeamKpiOverview = (period = 'current'): Promise<TeamKpiSummary[]> =>
  request<TeamKpiSummary[]>(`/admin/kpi/team-overview?period=${period}`);
```

---

## 5. 验收

- [ ] 家医端绩效页显示真实 b1/b2/b3/b4/b5 分数（来自 API，非假数据）
- [ ] b1+b2+b3+b4+b5 权重之和 = 100（对照 `12-ltc-kpi-rules.md` 核查）
- [ ] 闭环率/及时率显示实际百分比（如 "87%"）
- [ ] 与上月对比显示涨跌方向和数值
- [ ] 管理端 KPI 团队总览按 avgTotalScore 降序排列
- [ ] "查看扣分点"按钮可点击，弹出扣分列表
- [ ] 弹出列表顶部显示 `deductionTotal` 汇总扣分数
- [ ] 每条扣分项来自 `deductionItems[]`，标注"影响下次月度评价 · 不追溯已发权益"
- [ ] `deductionTotal` 字段为 number，`deductionItems` 字段为数组，TypeScript 无类型冲突
- [ ] 管理端团队总览显示 `weakestDimension` 字段（可选，无数据时不渲染）
- [ ] API 失败时前端不白屏，显示 "--" 占位

## 6. 工作量: 5h
