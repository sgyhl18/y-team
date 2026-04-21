# S9: ContextualSummary 真实化 + Codex 并行 KPI 修复

> **日期**: 2026-04-10
> **审批**: 芹芹 8/10 通过
> **原则**: 先稳数据层再插 AI 层；provider-agnostic 设计；MVP 只接 3 类数据源

---

## Context

四层审计 L2 ~55%。ContextualSummaryService 是唯一 **0 数据库查询** 的 Service（整个 mock）。
本轮目标：把 6 个结构化字段从真实数据生成，`aiNarrative` 抽象为可替换的 NarrativeClient 接口。

---

## Part 1: S9-MA — ContextualSummary 真实化 MVP

### 架构（芹芹审定的 4 层）

```
ContextualSummaryService
    ├── RealDataAggregator        ← 查数据、算结构化字段
    ├── NarrativePromptBuilder    ← 结构化数据 → 统一输入对象
    ├── NarrativeClient（接口）    ← provider-agnostic
    │      ├── TemplateNarrativeClient   ← MVP 默认：模板拼接，零外部依赖
    │      └── (未来) ClaudeNarrativeClient / ManagedAgentClient / ...
    └── NarrativeFallbackBuilder  ← 模型失败时的兜底模板
```

### MVP 范围：只接 3 类数据源

| 数据源 | 用于哪些字段 | Repo |
|---|---|---|
| `vital_measurements` | missedItems（血压/血糖未记录）、trends | 通过 `HealthService` |
| `followup_tasks` | missedItems（逾期任务）、upcomingItems（待办） | `FollowupTaskRepository` |
| `appointments` | upcomingItems（近期预约） | `AppointmentRepository` |

**MVP 不接**（降低首版风险）：
- ~~care_gap_instances~~ → suggestedActions 先用规则推导，不查 gap 表
- ~~hgi_scores~~ → scoreDelta 先返回 `{hDelta: 0, pDelta: 0}`，标记 TODO

> ⚠️ **scoreDelta 临时口径**: S9 只真实化 6/7 字段，scoreDelta 仍为占位 (0,0)。后续接 hgi_scores 后升级。

### Phase 1: RealDataAggregator

**新建**: `backend/.../crossend/RealDataAggregator.java`

```java
@Component
public class RealDataAggregator {

    // 注入 3 个现有 Repo/Service
    private final HealthService healthService;
    private final FollowupTaskRepository taskRepo;
    private final AppointmentRepository appointmentRepo;

    /**
     * 聚合真实数据，生成 6 个结构化字段。
     * aiNarrative 不在这里生成——交给 NarrativeClient。
     */
    public AggregatedData aggregate(String personaKey, long since) {
        var vitals = healthService.getRecentVitals(personaKey, 7);
        var tasks = taskRepo.findByPatientKey(personaKey);
        var appointments = appointmentRepo.findByPersonaKey(personaKey);

        return AggregatedData.builder()
            .missedItems(buildMissedItems(personaKey, vitals, tasks, since))
            .upcomingItems(buildUpcomingItems(appointments, tasks))
            .trends(buildTrends(vitals))
            .scoreDelta(new ScoreDeltaDto(0, 0))  // TODO: 接 hgi_scores
            .suggestedActions(buildActions(vitals, tasks))
            .build();
    }
}
```

> ⚠️ **实现前先确认** `healthService.getRecentVitals()` 的返回结构，确保按类型可直接消费。
> 如果返回结构不合适，RealDataAggregator 需自行查 `vital_measurements` 表。

**missedItems 判断规则（纯 Java）**：
- 血压：`vital_measurements WHERE type='BLOOD_PRESSURE'` 近 2 天无记录 → missedItem
- 血糖：同理 `type='BLOOD_GLUCOSE'`
- 任务：`followup_tasks WHERE status='pending' AND due_date < today` → missedItem
- 类型映射：`vital-missing` / `followup` / `task`

**upcomingItems 判断规则**：
- `appointments WHERE appointment_date BETWEEN today AND today+7` → upcomingItem
- `followup_tasks WHERE status='pending' AND due_date BETWEEN today AND today+7` → upcomingItem

**trends 判断规则**：
- 近 7 天血压均值 vs 前 7 天血压均值 → direction: up/down/stable
- 阈值：变化 > 5% → up/down，否则 stable

### Phase 2: NarrativeClient 接口

**新建**: `backend/.../crossend/NarrativeClient.java`

```java
public interface NarrativeClient {
    String generateNarrative(NarrativeInput input);
}

// 统一输入对象
public record NarrativeInput(
    String personaName,
    List<MissedItemDto> missedItems,
    List<UpcomingItemDto> upcomingItems,
    List<TrendDto> trends
) {}
```

### Phase 3: TemplateNarrativeClient（MVP 默认实现）

**新建**: `backend/.../crossend/TemplateNarrativeClient.java`

```java
@Component
@Primary
public class TemplateNarrativeClient implements NarrativeClient {

    @Override
    public String generateNarrative(NarrativeInput input) {
        var sb = new StringBuilder(input.personaName() + "，");
        if (input.missedItems().isEmpty() && input.upcomingItems().isEmpty()) {
            sb.append("近期健康状况良好，请继续保持。");
        } else {
            if (!input.missedItems().isEmpty()) {
                sb.append("有").append(input.missedItems().size()).append("项待关注：");
                sb.append(input.missedItems().stream()
                    .map(MissedItemDto::getTitle)
                    .collect(Collectors.joining("、")));
                sb.append("。");
            }
            if (!input.upcomingItems().isEmpty()) {
                sb.append("近期有").append(input.upcomingItems().get(0).getTitle());
                sb.append("等").append(input.upcomingItems().size()).append("项安排。");
            }
        }
        return sb.toString();
    }
}
```

**零外部依赖、零 token 消耗**，叙事基于真实数据生成。

### Phase 4: ContextualSummaryService 改造

**改造**: `backend/.../crossend/ContextualSummaryService.java`

```java
@Service
public class ContextualSummaryService {

    private final RealDataAggregator aggregator;
    private final NarrativeClient narrativeClient;

    public ContextualSummaryDto getSummary(String personaKey, long since) {
        // 1. 聚合真实数据
        var data = aggregator.aggregate(personaKey, since);

        // 2. 生成叙事（通过可替换接口）
        var profile = aggregator.getProfile(personaKey);
        String narrative;
        try {
            narrative = narrativeClient.generateNarrative(
                new NarrativeInput(profile.getName(),
                    data.missedItems(), data.upcomingItems(), data.trends()));
        } catch (Exception e) {
            narrative = profile.getName() + "，近期健康状况良好。";
        }

        // 3. 组装 DTO（契约不变，前端零改动）
        return new ContextualSummaryDto(
            data.timeWindowDays(),
            narrative,
            data.missedItems(),
            data.upcomingItems(),
            data.trends(),
            data.scoreDelta(),
            data.suggestedActions()
        );
    }
}
```

### Phase 5: 缓存（最轻量）

直接在 Service 层加 `@Cacheable`，不建独立 CacheService：

```java
@Cacheable(value = "contextualSummary", key = "#personaKey + '_' + #since")
public ContextualSummaryDto getSummary(String personaKey, long since) { ... }
```

> ⚠️ **cache key 包含 since**，避免不同 since 值共用缓存结果。
> Spring Boot 自带 ConcurrentMapCacheManager，零依赖。

### 文件清单（S9-MA）

| # | 文件 | 改动 |
|---|---|---|
| 1 | 新建 `backend/.../crossend/RealDataAggregator.java` | 3 类数据源聚合 → 6 个结构化字段 |
| 2 | 新建 `backend/.../crossend/NarrativeClient.java` | 接口 + NarrativeInput record |
| 3 | 新建 `backend/.../crossend/TemplateNarrativeClient.java` | MVP 模板拼接实现 |
| 4 | 改造 `backend/.../crossend/ContextualSummaryService.java` | 注入 aggregator + client，替换全部硬编码 |
| 5 | 改造 `backend/.../crossend/ContextualSummaryController.java` | 无改动（或极小调整） |

**不新建**：无新表、无新依赖、无外部 API 调用。

### 验证

```bash
# 1. 真实 missedItems（li_mother 有血压/血糖种子，但如果 2 天无新记录则出现）
curl -s http://localhost:8080/api/v1/health/li_mother/contextual-summary?since=0 \
  -H "Authorization: Bearer test" | jq '.data.missedItems'

# 2. 真实 upcomingItems（li_mother 有 appointments 种子）
curl -s http://localhost:8080/api/v1/health/li_mother/contextual-summary?since=0 \
  -H "Authorization: Bearer test" | jq '.data.upcomingItems'

# 3. aiNarrative 基于真实数据（不再是硬编码的"王大妈，您的血压..."）
curl -s http://localhost:8080/api/v1/health/li_mother/contextual-summary?since=0 \
  -H "Authorization: Bearer test" | jq '.data.aiNarrative'

# 4. li_main（健康人群）应该返回"近期健康状况良好"
curl -s http://localhost:8080/api/v1/health/li_main/contextual-summary?since=0 \
  -H "Authorization: Bearer test" | jq '.data.aiNarrative'

# 5. 前端验证：参保人端 → 效率视图 → ContextualBriefCard 显示真实数据
```

### 后续升级路径（非 S9 范围）

```
S9 MVP: TemplateNarrativeClient（模板拼接，零 token）
    ↓
S10+: ClaudeNarrativeClient（Claude Messages API，直接调用）
    ↓
S12+: ClaudeManagedAgentClient（Managed Agents，session 持久化 + MCP）
```

每一步只替换 `NarrativeClient` 实现类，业务层不动。

---

## Part 2: S9-CX — Codex 并行任务（可立即执行）

> 以下任务数据源和计算逻辑已明确，Codex 可独立执行，无需等 S9-MA。

### S9-CX-A: 医生首页 5 KPI 真实化

**文件**: `backend/.../followup/DoctorService.java` `getDoctorProfile()` (L193-221)

| KPI | 当前硬编码 | 改为真实查询 | 数据源 |
|---|---|---|---|
| `monthlyIncome` | `4250.00` | `SUM(amount) WHERE status='SETTLED' AND period_month=当月` | `doctorSettlementRepository` |
| `incomeGrowth` | `"+12%"` | `(当月settled - 上月settled) / 上月settled × 100`，格式化 `"+X%"` / `"-X%"` | 同上查两个月 |
| `closureRate` | `92` | `completed / total × 100`（`getStats()` 已有 completed，补 total） | `followupTaskRepository` |
| `timelyRate` | `88` | `COUNT(completed AND last_visit_date <= due_date) / completed × 100` | `followupTaskRepository` 需新增方法 |
| `qcPassRate` | `96` | `SUM(score) / SUM(total) × 100`（`getPerformanceStats()` 已有查询） | `doctorQualityScoreRepository` |

**新增 Repository 方法**:
- `FollowupTaskRepository.countByDoctorKey(String key)` — 总任务数
- `FollowupTaskRepository.countByDoctorKeyAndStatusAndLastVisitDateLessThanEqual(...)` — 及时完成数

**不改**（等后续）: `institution`(P2)、`teamOnlineToday`(P3)

### S9-CX-B: 照护师 2 KPI + 结算金额真实化

> ⚠️ **需先确认数据口径再执行**：`ltc_caregiver_kpi.caregiver_name` vs `caregiver_key` 关联方式。
> 如果 name 不是强唯一，后面会有错配风险。建议方案：通过 `caregiver_profiles.name` JOIN。

**文件**: `backend/.../homevisit/CaregiverController.java` `getMe()` (L115-132)

| KPI | 改为 | 数据源 |
|---|---|---|
| `completedOrders=18` | `COUNT(status='completed' AND visitDate in 当月)` | `HomeVisitRepository` 新增 count 方法 |
| `serviceCompletionRate=96` | `completedOrders / totalOrders × 100` | 同上 |
| `settledAmount=1680` | `SUM(payout_amount) WHERE status='settled' AND period=当月` | `LtcCaregiverKpiRepository` |
| `settledCount=10` | `COUNT WHERE status='settled'` | 同上 |
| `pendingAmount=770` | `SUM(payout_amount) WHERE status!='settled'` | 同上 |
| `pendingCount=8` | `COUNT WHERE status!='settled'` | 同上 |

**不改**（等芹芹给规则 A-G）: overallScore/grade/onTimeRate/qcScore/evidenceCompletionRate/customerRating/percentile

### S9-CX-C: 统一任务完成路径（L3 关键修复）

**问题**: 两条路径行为不一致
- 路径 A: `POST /tasks/{key}/{taskId}/complete`（CrossEndController）→ 只改 completed=true
- 路径 B: `POST /health/{personaKey}/tasks/{taskId}/complete`（CrossEndController）→ TaskCompletionFacade 完整闭环

**修复方案**: 路径 A 内部调 TaskCompletionFacade，而非直接改 status。

**文件**:
- `backend/.../crossend/CrossEndController.java` — 路径 A 所在
- `backend/.../crossend/TaskCompletionFacade.java` — 闭环逻辑

**验证**: 通过路径 A 完成任务后，确认积分发放 + CareGap 重评触发。

### S9-CX-D: 医生完成任务 → KPI 联动（依赖 A，无额外代码）

S9-CX-A 将 KPI 改为实时查询后，`PATCH /doctor/tasks/{id}` 改 status 后，下次调 `GET /doctor/me` 自动反映最新 KPI。无需额外代码。

---

## 执行计划

```
┌──────────────────────────┐    ┌──────────────────────────┐
│ S9-MA（芹芹 + Claude）    │    │ S9-CX（Codex 独立执行）   │
│                          │    │                          │
│ 1. RealDataAggregator    │    │ A. 医生 5 KPI 真实化      │
│ 2. NarrativeClient 接口   │    │ B. 照护师 2 KPI + 结算    │
│ 3. TemplateNarrativeClient│    │    (需先确认口径)          │
│ 4. Service 改造           │    │ C. 统一任务完成路径       │
│ 5. 验证                   │    │                          │
└──────────────────────────┘    └──────────────────────────┘
        两条线零依赖，可完全并行
```

## Codex 执行优先级

```
S9-CX-A（医生 5 KPI）      ← 立即可执行，数据表+逻辑全有
S9-CX-C（任务完成路径统一） ← 立即可执行，改 Controller 调用
S9-CX-B（照护师 KPI+结算）  ← 确认 name/key linkage 后执行
```

---

## 预期效果

| 指标 | 当前 | S9 后 |
|---|---|---|
| L2 真实化 | ~55% | **~65%** |
| L3 闭环化 | ~30% | **~38%** |
| ContextualSummary | 100% mock | **6/7 字段真实**（aiNarrative 模板化，scoreDelta 占位） |
| NarrativeClient 接口 | 无 | **已抽象**，后续可插 Claude/其他模型 |

---

## 风险

1. **`healthService.getRecentVitals()` 返回结构**: 需先确认是否按类型可直接消费，否则 RealDataAggregator 需自行查表。
2. **S9-CX-B linkage**: `ltc_caregiver_kpi.caregiver_name` 非强唯一，需确认 JOIN 策略。
3. **种子数据覆盖**: li_main/li_wife/li_child 可能无 vitals 种子，missedItems 会全空 → aiNarrative 输出"近期健康状况良好"（正确行为）。
