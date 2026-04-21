# S25: 五维 KPI 前端对接

> **日期**: 2026-04-11 | **状态**: 待执行（S24 之后）
> **类型**: 前端 + 少量后端（接入层）
> **前置**: S24 完成（KpiCalculationService + KpiAdminController + ShadowSettlementService 可用）
> **目标**: 让 S24 的五维 KPI 从"后端算了但没人看得到"变成"管理层和医生都能看到分数/档位/明细"

---

## Context

**现状**：
- S24 建了 4 张表（kpi_metrics/kpi_scores/kpi_score_items/settlement_calculations）
- S24 建了 `KpiAdminController`（`/admin/kpi/`）含 calculate、calculate-all、scores、items、settlements、rankings 6 个端点
- 但**前端完全不知道这些端点存在**
- 管理端 `MedKpiStatsPage` 用旧的 6 轴团队雷达图（有效签约/随访覆盖/Gap关闭/HTN/DM/转诊闭环），数据来自 `GET /admin/med/kpi/teams` + mock fallback
- 医生端 `P9_PerformanceStats` 用旧的 4 维质量评分（CONTRACT/CHRONIC/REFERRAL/SATISFACTION），数据来自 `GET /doctor/performance`
- 医生端 `P17_SettlementDetail` 展示单条结算记录，与 KPI 无关联

**芹芹确认（2026-04-11）**：
1. 医生端：五维 KPI 全部可见，挂起项标记"暂未启用"，含档位和排名
2. 管理端：保留现有团队雷达 + 新增"医生 KPI 排行榜" Tab，展示五维得分+档位+钻取

**芹芹审阅修正（4 条，2026-04-11）**：

1. **权重从 DB 读取**：展示层绝不能硬编码业务权重，必须从 `kpi_metrics` 表获取
2. **增加 displayScore 折算分**：`displayScore = totalScore`（已经是折算后的），但 API 必须同时返回 `rawScore` 和 `activeWeight` 让前端能解释"82/82 和 82/100 的区别"
3. **排行榜加可比性控制**：`activeWeight >= 80` 才参与正式排名，否则灰掉标"口径未成熟"
4. **触发计算加保护**：二次确认弹窗 + 防重复点击

**设计原则**：
- 新增内容用新组件/新 Tab，不破坏现有页面的数据流
- 调用 S24 已有的 Admin API，医生端需要新增一个 doctor-facing 端点（复用同一 Service）
- 挂起维度（b3 满意度、b5 无数据子项）明确展示为"暂未启用"并注明原因，不隐藏
- **展示层的权重/名称全部从后端 API 返回，前端不硬编码业务规则**

---

## 执行计划（4 项）

---

### S25-A: 后端 — 医生端 KPI 查询接口

> **问题**：S24 的 `KpiAdminController` 在 `/admin/kpi/` 下，需要 admin 权限。
> 医生端需要自己的端点查看**自己的** KPI，不能调 admin 接口。

**改文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`

**新增 2 个端点**：

```java
// 查看当前医生的 KPI 得分历史
@GetMapping("/kpi/scores")
public ApiResponse<List<Map<String, Object>>> getMyKpiScores() {
    String doctorKey = getCurrentDoctorKey(); // 从 JWT 提取
    List<KpiScore> scores = kpiScoreRepo.findByDoctorKeyOrderByPeriodMonthDesc(doctorKey);
    List<Map<String, Object>> result = scores.stream().map(s -> Map.<String, Object>of(
        "periodMonth", s.getPeriodMonth(),
        "totalScore", s.getTotalScore(),
        "activeWeight", s.getActiveWeight(),
        "scoreTier", s.getScoreTier() != null ? s.getScoreTier() : "",
        "settlementMode", s.getSettlementMode()
    )).toList();
    return ApiResponse.ok(result);
}

// 查看当前医生某月的 KPI 明细
@GetMapping("/kpi/scores/{period}/items")
public ApiResponse<Map<String, Object>> getMyKpiItems(@PathVariable String period) {
    String doctorKey = getCurrentDoctorKey();
    KpiScore score = kpiScoreRepo.findByDoctorKeyAndPeriodMonth(doctorKey, period)
        .orElseThrow(() -> new RuntimeException("Score not found for " + period));
    List<KpiScoreItem> items = kpiScoreItemRepo.findByKpiScoreId(score.getId());

    // 获取该医生在同期的排名
    SettlementCalculation settlement = settlementRepo
        .findByDoctorKeyAndPeriodMonth(doctorKey, period).orElse(null);

    // ⚠️ 芹芹审阅修正：权重从 kpi_metrics 表读取，不硬编码
    Map<String, KpiMetric> metricMap = kpiMetricRepo.findByEnabledTrue().stream()
        .collect(Collectors.toMap(KpiMetric::getMetricCode, m -> m));

    List<Map<String, Object>> itemDetails = items.stream().map(item -> {
        KpiMetric metric = metricMap.get(item.getMetricCode());
        Map<String, Object> m = new HashMap<>();
        m.put("metricCode", item.getMetricCode());
        m.put("metricName", metric != null ? metric.getMetricName() : item.getMetricCode());
        m.put("weight", metric != null ? metric.getWeight() : 0);
        m.put("rawRate", item.getRawRate());
        m.put("weightedScore", item.getWeightedScore());
        m.put("numerator", item.getNumerator());
        m.put("denominator", item.getDenominator());
        m.put("detail", item.getDetailJson());
        return m;
    }).toList();

    // ⚠️ 芹芹审阅修正：同时返回 rawScore 和 displayScore，让前端能解释折算逻辑
    int activeWeight = score.getActiveWeight() != null ? score.getActiveWeight() : 100;
    BigDecimal rawScore = score.getRawScore() != null ? score.getRawScore()
        : score.getTotalScore().multiply(BigDecimal.valueOf(activeWeight))
            .divide(BigDecimal.valueOf(100), 1, RoundingMode.HALF_UP);

    Map<String, Object> result = new HashMap<>();
    result.put("doctorKey", doctorKey);
    result.put("period", period);
    result.put("totalScore", score.getTotalScore());   // 折算后百分制（展示用）
    result.put("rawScore", rawScore);                   // 折算前原始分（解释用）
    result.put("activeWeight", activeWeight);           // 可用权重（解释用）
    result.put("tier", score.getScoreTier());
    result.put("mode", score.getSettlementMode());
    result.put("items", itemDetails);
    if (settlement != null) {
        result.put("rank", settlement.getRankInPeriod());
        result.put("totalDoctors", settlement.getTotalDoctors());
        result.put("maturity", settlement.getMaturityLabel());
    }
    return ApiResponse.ok(result);
}
```

**需注入的依赖**：
```java
private final KpiScoreRepository kpiScoreRepo;
private final KpiScoreItemRepository kpiScoreItemRepo;
private final SettlementCalculationRepository settlementRepo;
```

---

### S25-B: 医生端 P9 — 新增五维 KPI 卡片

**改文件**: `frontend/doctor/api.ts` + `frontend/doctor/pages/P9_PerformanceStats.tsx`

#### S25-B1: api.ts 新增类型和调用

```typescript
// ─── KPI Types (S25) ─────────────────────────────────────────────
export interface KpiScoreSummary {
  periodMonth: string;
  totalScore: number;      // 折算后百分制
  activeWeight: number;    // 实际可用权重（< 100 表示有挂起维度）
  scoreTier: string;       // A/B/C/D
  settlementMode: string;  // SHADOW / LIVE
}

export interface KpiScoreItemDetail {
  metricCode: string;      // b1~b5
  metricName: string;      // 中文名
  weight: number;          // 权重
  rawRate: number | null;  // 原始比率
  weightedScore: number;   // 加权得分
  numerator: number | null;
  denominator: number | null;
  detail: string | null;   // JSON 明细
}

export interface KpiDetailResponse {
  doctorKey: string;
  period: string;
  totalScore: number;
  activeWeight: number;
  tier: string;
  mode: string;
  rank: number | null;
  totalDoctors: number | null;
  maturity: string | null;
  items: KpiScoreItemDetail[];
}

// 查询当前医生 KPI 明细
export async function getDoctorKpiDetail(period: string): Promise<KpiDetailResponse> {
  const res = await fetch(`/api/v1/doctor/kpi/scores/${period}/items`, {
    headers: authHeaders(),
  });
  const json = await res.json();
  return json.data;
}

// 查询当前医生 KPI 历史
export async function getDoctorKpiScores(): Promise<KpiScoreSummary[]> {
  const res = await fetch('/api/v1/doctor/kpi/scores', {
    headers: authHeaders(),
  });
  const json = await res.json();
  return json.data ?? [];
}
```

#### S25-B2: P9_PerformanceStats.tsx 新增"五维 KPI"卡片

**设计**：在现有"收益"和"质量"两个 Tab 之间新增第三个 Tab："KPI 评估"。

**组件结构**：

```
┌─────────────────────────────────────┐
│  [收益] [质量] [KPI 评估]           │  ← Tab 栏新增
├─────────────────────────────────────┤
│  ┌─ 总分卡片 ─────────────────────┐ │
│  │  82.5 分  B 档                 │ │
│  │  排名 #2/3   影子模式          │ │
│  │  可用权重 82/100               │ │
│  └────────────────────────────────┘ │
│                                     │
│  ┌─ b1 服务执行率 (25%) ─────────┐ │
│  │  ████████████░░░  72%          │ │
│  │  完成 36 / 应完成 50           │ │
│  └────────────────────────────────┘ │
│  ┌─ b2 缺口关闭率 (30%) ─────────┐ │
│  │  ██████████░░░░░  65%          │ │
│  │  关闭 13 / 有效分母 20         │ │
│  └────────────────────────────────┘ │
│  ┌─ b3 服务质量 (20%) ──────────┐  │
│  │  证据链合规 12%: ████████ 80%  │ │
│  │  满意度 8%: 暂未启用           │ │
│  └────────────────────────────────┘ │
│  ┌─ b4 及时性 (15%) ────────────┐  │
│  │  ██████████████░  88%          │ │
│  │  按时完成 22 / 总完成 25       │ │
│  └────────────────────────────────┘ │
│  ┌─ b5 临床结果 (10%) ──────────┐  │
│  │  血压达标 4%: ██████████ 67%   │ │
│  │  HbA1c 3%: 暂无数据           │ │
│  │  再入院 3%: 暂无数据           │ │
│  └────────────────────────────────┘ │
│                                     │
│  ┌─ 口径说明 ─────────────────────┐ │
│  │  口径成熟度: MEDIUM             │ │
│  │  当前为影子评估，不关联支付     │ │
│  └────────────────────────────────┘ │
└─────────────────────────────────────┘
```

**关键 UI 规则**：
- 挂起维度（b3 满意度、b5 无数据子项）显示灰色条 + 带原因的挂起标签
- 有数据的子项显示进度条 + numerator/denominator
- 档位用颜色区分：A=绿 B=蓝 C=黄 D=红
- 底部口径说明卡片：展示 `maturity`、`activeWeight`、`SHADOW` 模式提示
- 排名只显示"第 X 名 / 共 Y 名"，不显示其他医生的分数
- ⚠️ **可比性控制**：`activeWeight < 80` 的医生，排名行灰掉 + 标记"口径未成熟"，不参与正式排名排序

**数据流**：
```
页面 mount
  → getDoctorKpiDetail(currentPeriod)
  → 如果 404/无数据 → 展示 EmptyView("暂无本月 KPI 数据，请联系管理员触发计算")
  → 有数据 → 渲染五维卡片
```

**⚠️ 不改动现有 Tab**：现有的"收益"和"质量" Tab 保持不变（数据来源不同，旧 quality 对应 `doctor_quality_scores`，新 KPI 对应 `kpi_scores`）。

---

### S25-C: 管理端 MedKpiStatsPage — 新增"医生 KPI 排行榜" Tab

**改文件**: `frontend/admin/api.ts` + `frontend/admin/pages/MedKpiStatsPage.tsx`

#### S25-C1: admin/api.ts 新增类型和调用

```typescript
// ─── S25: 五维 KPI 管理端 API ─────────────────────────────────
export interface KpiRankingItem {
  rank: number;
  doctorKey: string;
  doctorName?: string;
  totalScore: number;
  activeWeight: number; // ⚠️ 芹芹审阅修正：用于可比性判断
  tier: string;        // A/B/C/D
  maturity: string;    // HIGH/MEDIUM/LOW
}

// ⚠️ 芹芹审阅修正：activeWeight >= 80 才参与正式排名
const RANKING_COMPARABLE_THRESHOLD = 80;
export const isComparable = (item: KpiRankingItem) =>
  item.activeWeight >= RANKING_COMPARABLE_THRESHOLD;

export interface AdminKpiItemDetail {
  metricCode: string;
  rawRate: number | null;
  weightedScore: number;
  numerator: number | null;
  denominator: number | null;
  detail: string | null;
}

export interface AdminKpiDetailResponse {
  doctorKey: string;
  period: string;
  totalScore: number;
  activeWeight: number;
  tier: string;
  mode: string;
  items: AdminKpiItemDetail[];
}

// 获取排行榜
export async function getKpiRankings(period: string): Promise<KpiRankingItem[]> {
  const res = await fetch(`/api/v1/admin/kpi/rankings/${period}`, {
    headers: adminAuthHeaders(),
  });
  const json = await res.json();
  return json.data ?? [];
}

// 获取单医生 KPI 明细
export async function getAdminKpiDetail(doctorKey: string, period: string): Promise<AdminKpiDetailResponse> {
  const res = await fetch(`/api/v1/admin/kpi/${doctorKey}/scores/${period}/items`, {
    headers: adminAuthHeaders(),
  });
  const json = await res.json();
  return json.data;
}

// 手动触发全部医生计算
export async function triggerKpiCalculateAll(period: string): Promise<{ calculated: number }> {
  const res = await fetch(`/api/v1/admin/kpi/calculate-all?period=${period}`, {
    method: 'POST',
    headers: adminAuthHeaders(),
  });
  const json = await res.json();
  return json.data;
}
```

#### S25-C2: MedKpiStatsPage.tsx 改造

**改动策略**：在页面顶部 Header 区域新增一个 Tab 切换器：

```
[团队总览]  [医生 KPI 排行榜]
```

- 默认选中"团队总览"→ 显示现有的团队卡片 + 雷达图 + 6 轴 KPI 条
- 切到"医生 KPI 排行榜"→ 显示新组件

**新增组件 `DoctorKpiRankingTab`**：

```
┌────────────────────────────────────────────────────────────┐
│  医生 KPI 排行榜                                           │
│  [本月 ▼]  [触发计算]                                      │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  # │ 医生     │ 总分  │ 档位 │ 可用权重 │ 口径  │ 操作          │
│  ──┼──────────┼───────┼──────┼──────────┼───────┼──────          │
│  1 │ 李慧芳   │ 85.2  │ A    │ 82/100   │ MED   │ [查看明细]     │
│  2 │ 王德辉   │ 72.1  │ B    │ 82/100   │ MED   │ [查看明细]     │
│  ░ │ 系统管理 │ 68.5  │ C    │ 72/100   │ LOW   │ [查看明细]     │
│    │          │       │      │ ⚠口径未成熟                       │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

**点击"查看明细"→ 右侧抽屉展示五维 KPI 明细**：

```
┌─ 医生 KPI 明细 ──────────────────────┐
│  李慧芳  2026-04   A 档               │
│  总分 85.2 / 可用权重 82              │
│                                       │
│  b1 服务执行率 (25%)                  │
│  ████████████████░░  88%  22/25       │
│                                       │
│  b2 缺口关闭率 (30%)                  │
│  ██████████████░░░░  75%  15/20       │
│                                       │
│  b3 服务质量 (20%)                    │
│  证据链 12%: ████████ 80%  8/10       │
│  满意度 8%: ░░░ 暂未启用              │
│                                       │
│  b4 及时性 (15%)                      │
│  ██████████████████  92%  23/25       │
│                                       │
│  b5 临床结果 (10%)                    │
│  血压 4%: ████████ 67%  4/6           │
│  HbA1c 3%: ░░░ 暂无数据              │
│  再入院 3%: ░░░ 暂无数据              │
│                                       │
│  口径成熟度: MEDIUM                   │
│  当前为影子评估                       │
└───────────────────────────────────────┘
```

**"触发计算"按钮**（⚠️ 芹芹审阅修正：加保护）：
- 点击后**先弹二次确认弹窗**：`"确认重新计算 ${period} 全部医生 KPI？（将覆盖该月已有数据）"`
- 确认后调用 `POST /admin/kpi/calculate-all?period=2026-04`
- **防重复点击**：按钮在请求期间 disabled + loading spinner，请求结束前不可再次点击
- 计算完成后刷新排行榜 + 成功 toast：`"已完成 ${calculated} 名医生 KPI 计算"`
- 失败时显示错误 toast，按钮恢复可点击

---

### S25-D: 前端 KPI 明细组件抽取

> 医生端 P9 和管理端排行榜钻取都需要展示"五维 KPI 明细"，提取为共享组件。

**新文件**: `frontend/shared/KpiDimensionCard.tsx`

**组件接口**：

```typescript
interface KpiDimensionCardProps {
  items: Array<{
    metricCode: string;
    metricName: string;
    weight: number;
    rawRate: number | null;
    weightedScore: number;
    numerator: number | null;
    denominator: number | null;
    detail: string | null;  // JSON string
  }>;
  totalScore: number;
  activeWeight: number;
  tier: string;
  rank?: number | null;
  totalDoctors?: number | null;
  maturity?: string | null;
  mode: string;
}
```

**组件职责**：
1. 顶部总分卡片（分数 + 档位颜色 + 排名）
2. 逐维度展示进度条
3. b3 特殊处理：拆分证据链（真实）和满意度（标记挂起）
4. b5 特殊处理：按子项拆分，无数据子项标记"暂无数据"
5. 底部口径说明卡片

**b3/b5 挂起展示逻辑**：

```typescript
// 从 detail JSON 解析 b3 状态
function parseB3Detail(detail: string | null) {
  if (!detail) return { evidenceRate: null, satisfactionStatus: 'SUSPENDED' };
  const d = JSON.parse(detail);
  return {
    evidenceRate: d.evidenceRate,
    evidenceScore: d.evidenceScore,
    satisfactionStatus: d.satisfactionStatus ?? 'SUSPENDED',
    suspendedWeight: d.suspendedWeight ?? 8,
  };
}

// 从 detail JSON 解析 b5 状态
function parseB5Detail(detail: string | null) {
  if (!detail) return { bpControlRate: null, hba1cControlRate: null, readmitRate: null };
  const d = JSON.parse(detail);
  return {
    bpControlRate: d.bpControlRate,       // null = 暂无数据
    hba1cControlRate: d.hba1cControlRate, // null = 暂无数据
    readmitRate: d.readmitRate,           // null = 暂无数据
    enabledWeight: d.enabledWeight ?? 0,
    suspendedWeight: d.suspendedWeight ?? 10,
    status: d.status,                      // PARTIAL / SUSPENDED
  };
}
```

**挂起项 UI**：
```html
<!-- 有数据 -->
<div class="h-2 bg-emerald-500 rounded-full" style="width: 72%" />
<span>72% (36/50)</span>

<!-- 挂起/无数据 -->
<div class="h-2 bg-gray-200 rounded-full" />
<span class="text-gray-400 text-xs">暂未启用（评价系统未上线）</span>
<!-- b5 无数据子项 -->
<span class="text-gray-400 text-xs">暂无数据（未接入检验系统）</span>
```

---

## 执行依赖关系

```
S25-A (后端 doctor KPI 端点) ──→ S25-B (医生端 P9)
                             ──→ S25-D (共享组件)
                                    ↓
S25-D (KpiDimensionCard)   ──→ S25-B (P9 使用)
                           ──→ S25-C (MedKpiStatsPage 使用)
```

实际执行建议：
1. **S25-D**（共享组件 KpiDimensionCard）— 先做
2. **S25-A**（后端 doctor 端点）— 可与 S25-D 并行
3. **S25-B**（医生端 P9）— 依赖 S25-A + S25-D
4. **S25-C**（管理端排行榜 Tab）— 依赖 S25-D，使用 S24 已有的 admin API

---

## 不做（明确排除）

| 项 | 原因 |
|---|---|
| 替换现有 P9 的"收益"和"质量" Tab | 旧数据来源不同（doctor_settlements / doctor_quality_scores），新旧并行 |
| 替换 MedKpiStatsPage 的团队雷达图 | 芹芹确认保留，新增 Tab 不动旧页 |
| P17 结算详情改造 | S24 影子模式不出金额，P17 仍展示旧的单条结算记录 |
| LIVE 结算模式 UI | SHADOW 阶段不需要 |
| 照护师端/团队 KPI 接入 | 已有独立体系，后续对齐 |
| b3 满意度真实接入 | 需要评价系统，后续 Sprint |
| b5 检验/住院数据接入 | 需要 HIS 接口，后续 Sprint |

---

## 文件改动清单

| # | 任务 | 文件 | 改动 | 新/改 |
|---|---|---|---|---|
| 1 | S25-A | `DoctorController.java` | 新增 2 个 doctor KPI 端点 | 改 |
| 2 | S25-B | `frontend/doctor/api.ts` | 新增 KPI 类型定义 + 2 个 API 调用 | 改 |
| 3 | S25-B | `frontend/doctor/pages/P9_PerformanceStats.tsx` | 新增"KPI 评估" Tab | 改 |
| 4 | S25-C | `frontend/admin/api.ts` | 新增排行榜/明细类型 + 3 个 API 调用 | 改 |
| 5 | S25-C | `frontend/admin/pages/MedKpiStatsPage.tsx` | 新增"医生 KPI 排行榜" Tab + 钻取抽屉 | 改 |
| 6 | S25-D | `frontend/shared/KpiDimensionCard.tsx` | 五维 KPI 明细共享组件 | 新建 |

---

## 预期效果

| 指标 | S24 后 | S25 后 |
|---|---|---|
| L3 业务闭环 | ~80% | **~85%** |
| KPI 可见性 | 后端有数据，前端看不到 | **医生+管理端都能看** |
| 医生自查 | 只有旧 4 维质量 | + **五维 KPI + 档位 + 排名** |
| 管理层工具 | 团队雷达图 | + **医生排行榜 + 明细钻取 + 触发计算** |
| 挂起维度 | 后端标记但前端不知道 | **明确展示"暂未启用"** |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 登录（管理员 + 医生）
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

DOC_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 4. 先触发 KPI 计算（S24 端点）
curl -s -X POST "http://localhost:8080/api/v1/admin/kpi/calculate-all?period=2026-04" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data', {})
print('calculated:', d.get('calculated'))
"

# 5. 验证医生端 KPI 端点（S25-A）
curl -s "http://localhost:8080/api/v1/doctor/kpi/scores" \
  -H "Authorization: Bearer $DOC_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
for s in data:
    print(f\"period={s.get('periodMonth')} score={s.get('totalScore')} tier={s.get('scoreTier')} active={s.get('activeWeight')}\")
"

# 6. 验证医生端 KPI 明细（S25-A）
curl -s "http://localhost:8080/api/v1/doctor/kpi/scores/2026-04/items" \
  -H "Authorization: Bearer $DOC_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data', {})
print(f\"total={d.get('totalScore')} tier={d.get('tier')} rank={d.get('rank')}/{d.get('totalDoctors')} maturity={d.get('maturity')}\")
for item in d.get('items', []):
    print(f\"  {item.get('metricCode')} {item.get('metricName')}: rate={item.get('rawRate')} score={item.get('weightedScore')} ({item.get('numerator')}/{item.get('denominator')})\")
"

# 7. 验证管理端排行榜（S24 端点，S25-C 前端调用）
curl -s "http://localhost:8080/api/v1/admin/kpi/rankings/2026-04" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
for r in data:
    print(f\"#{r.get('rank')} {r.get('doctorKey')}: {r.get('totalScore')} tier={r.get('tier')} maturity={r.get('maturity')}\")
"

# 8. 前端 build 回归
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 9. 四端登录回归
cd /Users/qq.huang/COPY-practice
for CRED in '{"phone":"13900139000","password":"admin123"}' \
            '{"phone":"13700137000","password":"doctor123"}' \
            '{"phone":"13600136000","password":"care123"}' \
            '{"phone":"13800138000","password":"demo123"}'; do
  echo "--- Login: $CRED ---"
  curl -s http://localhost:8080/api/v1/auth/login \
    -H 'Content-Type: application/json' -d "$CRED" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data',{}); print('name:', d.get('name'), '| role:', d.get('role'))
"
done
```

### S25 Walk-through（芹芹人工验证）

#### 医生端 P9

| # | 检查项 | 预期 |
|---|---|---|
| 1 | P9 页面有三个 Tab | 收益 / 质量 / KPI 评估 |
| 2 | "KPI 评估" Tab 显示总分 + 档位 | 如 82.5 分 B 档 |
| 3 | 五维明细各有进度条 | b1-b5 各显示 rawRate 和 numerator/denominator |
| 4 | b3 满意度显示"暂未启用（评价系统未上线）" | 灰色条 + 带原因标签 |
| 5 | b5 无数据子项显示"暂无数据（未接入检验系统）" | 灰色条 + 带原因标签 |
| 6 | 排名可见 | 如 "第 2 名 / 共 3 名" |
| 7 | 口径说明卡片 | 显示 SHADOW 模式 + maturity |
| 8 | 旧的"收益"和"质量" Tab 不受影响 | 数据正常，无变化 |

#### 管理端 MedKpiStatsPage

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 页面顶部有 Tab 切换 | [团队总览] [医生 KPI 排行榜] |
| 2 | "团队总览" Tab 保持原样 | 3 个团队卡片 + 雷达图 + 6 轴 KPI 条 |
| 3 | "医生 KPI 排行榜" Tab 显示排行表 | 3 个医生按总分降序 |
| 4 | 每行显示档位颜色标签 | A=绿 B=蓝 C=黄 D=红 |
| 5 | activeWeight < 80 的医生灰掉 | 标记"口径未成熟"，不参与正式排序 |
| 6 | 点击"查看明细"打开抽屉 | 展示五维 KPI 明细（同 P9 的五维卡片） |
| 7 | "触发计算"先弹确认框 | "确认重新计算？（将覆盖该月已有数据）" |
| 8 | "触发计算"防重复点击 | 请求中 disabled + spinner，完成后刷新 |
| 9 | 口径成熟度标记可见 | HIGH/MEDIUM/LOW |
