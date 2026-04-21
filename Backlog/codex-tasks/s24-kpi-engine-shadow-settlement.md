# S24: 五维 KPI 计算引擎 + 影子结算

> **日期**: 2026-04-10 | **状态**: 待执行（S23 之后）
> **类型**: 后端实现（高业务规则密度，需严格对齐芹芹确认的公式）
> **前置**: S23 完成（CareGap 闭环可用 + 医生 ID 直连）
> **目标**: 医生月度 KPI 自动计算（五维模型）+ 影子结算（只出分不结钱）

---

## Context

**现状**：
- `AdminDashboardService.computeKpiScore()` 有一套早期硬编码权重（40/30/20/10），用于管理端仪表盘
- `doctor_quality_scores` 表（V59）存在但全是种子数据，无真实计算
- `doctor_settlements` 表（V59）存在但金额硬编码
- S22/S23 做通了 CareGap 闭环 → b2（缺口关闭率）有了真实数据源
- 三套独立 KPI 系统（医生/照护师/团队）互不相通

**芹芹确认的五维 KPI 模型**（2026-04-10，替代原四维）：

| 维度 | 代码 | 权重 | 公式 | 数据就绪 | 口径成熟度 |
|---|---|---|---|---|---|
| 服务执行率 | b1 | 25% | 实际完成任务 / 应完成任务 × 25 | YES | HIGH |
| 缺口关闭率 | b2 | 30% | CLOSED gap / 有效分母 × 30（规则口径） | YES（S22/S23 后） | HIGH |
| 服务质量 | b3 | 20% | 证据链合规(12%) + 满意度(8%→试点挂起) | PARTIAL | LOW |
| 及时性 | b4 | 15% | 按时完成率 × 15 | YES | HIGH |
| 临床结果 | b5 | 10% | 血压达标(4%) + HbA1c达标(3%) + 再入院率(3%) | NO（依赖 HIS） | LOW |

**芹芹审阅修正（6 条，2026-04-10）**：

1. **b2 分母必须走规则口径**：只统计 `include_in_denominator=TRUE` + 归属该医生 + 本考核期实例，不能按状态硬算
2. **b3 方案A（保守型）**：证据链 12% 计入总分，满意度 8% 试点期挂起不计入；总分上限暂时 92，展示时按比例折算
3. **b5 无数据不计分**：有数据算真实，无数据该子项从权重中剔除 + 按已启用权重折算，不给满分
4. **影子结算只出档位/排名**：不出具体金额，或金额标记 `maturity=LOW`；下个 Sprint 再补金额模拟
5. **必须补重算/回溯能力**：按医生+月份重算 + 全量回溯重算
6. **必须补明细解释接口**：`GET /admin/kpi/{doctorKey}/scores/{period}/items`

**影子结算策略**：先跑 1 个周期只出分不结钱。SHADOW 阶段只输出排名、得分、档位，**不输出拟支付金额**。等口径稳定后再挂真实支付。

**旧权重处理**：`AdminDashboardService` 的 40/30/20/10 保持不动，S24 新引擎独立运行。

---

## 执行计划（5 项，含芹芹审阅的 6 条修正）

---

### S24-A: Flyway V69 — KPI 引擎表结构

**新文件**: `backend/src/main/resources/db/migration/V69__kpi_engine_tables.sql`

> **注意**：V67 被 S22-F 占用，V68 被 S23-D 占用。如果前序 Sprint 版本号有变动，需调整。

```sql
-- S24-A: 五维 KPI 计算引擎表结构

-- 1. KPI 指标定义（配置表）
CREATE TABLE kpi_metrics (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    metric_code     VARCHAR(10)  NOT NULL UNIQUE,      -- b1, b2, b3, b4, b5
    metric_name     VARCHAR(50)  NOT NULL,
    weight          INT          NOT NULL,              -- 百分比，5 个加起来 = 100
    formula_type    VARCHAR(30)  NOT NULL,              -- RATIO / COMPOSITE / EXTERNAL
    data_source     VARCHAR(100),                       -- 描述性，用于文档
    enabled         BOOLEAN      NOT NULL DEFAULT TRUE,
    version         INT          NOT NULL DEFAULT 1,
    created_at      DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 种子数据（芹芹 2026-04-10 确认）
INSERT INTO kpi_metrics (metric_code, metric_name, weight, formula_type, data_source) VALUES
    ('b1', '服务执行率', 25, 'RATIO',     'profile_tasks: completed / total'),
    ('b2', '缺口关闭率', 30, 'RATIO',     'care_gap_instances: CLOSED / (DUE+OVERDUE)'),
    ('b3', '服务质量',   20, 'COMPOSITE', '证据链合规(12%) + 满意度(8%)'),
    ('b4', '及时性',     15, 'RATIO',     'profile_tasks: on_time / total'),
    ('b5', '临床结果',   10, 'COMPOSITE', '血压达标(4%) + HbA1c达标(3%) + 再入院率反向(3%)');

-- 2. KPI 评分记录（每医生每月一行）
CREATE TABLE kpi_scores (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    doctor_key      VARCHAR(50)  NOT NULL,
    period_month    VARCHAR(7)   NOT NULL,              -- '2026-04'
    total_score     DECIMAL(5,1) NOT NULL DEFAULT 0,    -- 0-100（折算后百分制）
    active_weight   INT          NOT NULL DEFAULT 100,  -- 实际可用权重（100 - 挂起权重）
    raw_score       DECIMAL(5,1) NOT NULL DEFAULT 0,    -- 折算前原始加权分
    score_tier      VARCHAR(10),                        -- A/B/C/D 档位（影子阶段核心输出）
    settlement_mode VARCHAR(10)  NOT NULL DEFAULT 'SHADOW',  -- SHADOW / LIVE
    calculated_at   DATETIME     NOT NULL,
    calculated_by   VARCHAR(50)  NOT NULL DEFAULT 'system',
    UNIQUE KEY uk_kpi_doctor_period (doctor_key, period_month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. KPI 评分明细（每医生每月每维度一行）
CREATE TABLE kpi_score_items (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    kpi_score_id    BIGINT       NOT NULL,
    metric_code     VARCHAR(10)  NOT NULL,              -- b1~b5
    raw_rate        DECIMAL(5,2),                       -- 原始比率 0.00~1.00
    weighted_score  DECIMAL(5,1) NOT NULL,              -- = raw_rate × weight
    numerator       INT,                                -- 分子
    denominator     INT,                                -- 分母
    detail_json     TEXT,                               -- 明细数据（如 b5 的各指标细分）
    FOREIGN KEY (kpi_score_id) REFERENCES kpi_scores(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. 影子结算记录（SHADOW 阶段只出档位/排名，不出金额）
CREATE TABLE settlement_calculations (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    doctor_key      VARCHAR(50)  NOT NULL,
    period_month    VARCHAR(7)   NOT NULL,
    kpi_score_id    BIGINT       NOT NULL,
    kpi_total_score DECIMAL(5,1) NOT NULL,
    score_tier      VARCHAR(5),                         -- A/B/C/D 档位
    rank_in_period  INT,                                -- 同期排名
    total_doctors   INT,                                -- 同期医生总数
    maturity_label  VARCHAR(10)  DEFAULT 'LOW',         -- HIGH/MEDIUM/LOW 口径成熟度
    base_amount     INT          NOT NULL DEFAULT 0,    -- SHADOW=0，LIVE=真实基础费（分）
    performance_pool INT         NOT NULL DEFAULT 0,    -- SHADOW=0，LIVE=真实绩效池（分）
    performance_ratio DECIMAL(5,4) NOT NULL DEFAULT 0,  -- SHADOW=0，LIVE=KPI得分率
    settlement_amount INT        NOT NULL DEFAULT 0,    -- SHADOW=0，LIVE=真实结算额（分）
    settlement_mode VARCHAR(10)  NOT NULL DEFAULT 'SHADOW',
    calculated_at   DATETIME     NOT NULL,
    FOREIGN KEY (kpi_score_id) REFERENCES kpi_scores(id),
    UNIQUE KEY uk_settle_doctor_period (doctor_key, period_month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

### S24-B: KpiCalculationService — 五维计算引擎（核心）

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiCalculationService.java`

**职责**: 给定 doctorKey + periodMonth，计算五维 KPI 并写入 kpi_scores + kpi_score_items。

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class KpiCalculationService {

    private final KpiMetricRepository metricRepo;
    private final KpiScoreRepository scoreRepo;
    private final KpiScoreItemRepository scoreItemRepo;
    private final ProfileTaskRepository taskRepo;
    private final CareGapInstanceRepository gapRepo;
    private final FollowupTaskRepository followupTaskRepo;
    // b5 需要 CFE 快照
    private final RuleEngineCfeSnapshotRepository cfeRepo;

    /**
     * 计算一个医生一个月的五维 KPI
     *
     * ⚠️ 权重折算逻辑（芹芹审阅修正）：
     *   - b3 满意度 8% 试点期挂起 → 可用权重 = 100 - 8 = 92
     *   - b5 无数据子项也挂起 → 可用权重进一步减少
     *   - rawTotal = 各维度 weightedScore 之和（上限 < 100）
     *   - displayScore = rawTotal / activeWeight × 100（折算到百分制）
     *   - 折算保证"数据缺失不给虚假高分，也不因缺失被惩罚"
     *
     * ⚠️ 公式由芹芹 2026-04-10 确认 + 审阅修正，不可自行修改
     */
    @Transactional
    public KpiScore calculate(String doctorKey, String periodMonth) {
        List<KpiMetric> metrics = metricRepo.findByEnabledTrue();

        // 如果已有该期记录，先删除（支持重算）
        scoreRepo.findByDoctorKeyAndPeriodMonth(doctorKey, periodMonth)
            .ifPresent(existing -> {
                scoreItemRepo.deleteByKpiScoreId(existing.getId());
                scoreRepo.delete(existing);
            });

        KpiScore score = new KpiScore();
        score.setDoctorKey(doctorKey);
        score.setPeriodMonth(periodMonth);
        score.setSettlementMode("SHADOW"); // 芹芹确认：默认 SHADOW
        score.setCalculatedAt(LocalDateTime.now());
        score.setCalculatedBy("system");
        score = scoreRepo.save(score);

        BigDecimal rawTotal = BigDecimal.ZERO;
        int activeWeight = 100;  // 初始满权重

        // b3 满意度挂起 = -8
        activeWeight -= 8;

        for (KpiMetric metric : metrics) {
            KpiScoreItem item = calculateMetric(doctorKey, periodMonth, metric);
            item.setKpiScoreId(score.getId());
            scoreItemRepo.save(item);
            rawTotal = rawTotal.add(BigDecimal.valueOf(item.getWeightedScore()));

            // b5 的 suspendedWeight 也需要从 activeWeight 中扣除
            if ("b5".equals(metric.getMetricCode()) && item.getDetailJson() != null) {
                // 解析 suspendedWeight（b5 无数据子项的权重）
                // 简化方式：numerator 存的是 enabledWeight，denominator 存的是 totalWeight
                int b5Enabled = item.getNumerator() != null ? item.getNumerator() : 0;
                int b5Suspended = metric.getWeight() - b5Enabled;
                activeWeight -= b5Suspended;
            }
        }

        // 折算到百分制：displayScore = rawTotal / activeWeight × 100
        BigDecimal displayScore = activeWeight > 0
            ? rawTotal.multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(activeWeight), 1, RoundingMode.HALF_UP)
            : BigDecimal.ZERO;

        score.setTotalScore(displayScore);
        score.setActiveWeight(activeWeight); // 新字段：记录实际可用权重
        scoreRepo.save(score);

        log.info("KPI calculated for doctor={} period={}: raw={} active={}% display={}",
            doctorKey, periodMonth, rawTotal, activeWeight, displayScore);
        return score;
    }

    private KpiScoreItem calculateMetric(String doctorKey, String periodMonth, KpiMetric metric) {
        KpiScoreItem item = new KpiScoreItem();
        item.setMetricCode(metric.getMetricCode());

        switch (metric.getMetricCode()) {
            case "b1" -> calculateB1(item, doctorKey, periodMonth, metric.getWeight());
            case "b2" -> calculateB2(item, doctorKey, periodMonth, metric.getWeight());
            case "b3" -> calculateB3(item, doctorKey, periodMonth, metric.getWeight());
            case "b4" -> calculateB4(item, doctorKey, periodMonth, metric.getWeight());
            case "b5" -> calculateB5(item, doctorKey, periodMonth, metric.getWeight());
            default -> {
                item.setRawRate(BigDecimal.ZERO);
                item.setWeightedScore(0.0);
            }
        }
        return item;
    }
}
```

#### b1 服务执行率（25%）

```java
/**
 * b1 = 实际完成任务 / 应完成任务 × 25
 * 数据源: profile_tasks (通过 FollowupTask 关联到 doctor)
 * ⚠️ 口径：芹芹确认 2026-04-10
 */
private void calculateB1(KpiScoreItem item, String doctorKey, String period, int weight) {
    // 统计该医生本月的所有 FollowupTask
    List<FollowupTask> tasks = followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey);
    // 过滤当月
    YearMonth ym = YearMonth.parse(period);
    List<FollowupTask> monthTasks = tasks.stream()
        .filter(t -> t.getDueDate() != null && YearMonth.from(t.getDueDate()).equals(ym))
        .toList();

    int total = monthTasks.size();
    int completed = (int) monthTasks.stream()
        .filter(t -> "completed".equals(t.getStatus()))
        .count();

    double rate = total > 0 ? (double) completed / total : 1.0; // 无任务视为满分
    item.setNumerator(completed);
    item.setDenominator(total);
    item.setRawRate(BigDecimal.valueOf(rate).setScale(2, RoundingMode.HALF_UP));
    item.setWeightedScore(rate * weight);
}
```

#### b2 缺口关闭率（30%）— 规则口径取分母

> **⚠️ 芹芹审阅修正**：分母必须走规则定义层，不能按状态硬算。三层条件缺一不可。

```java
/**
 * b2 = 本期已关闭的有效Gap / 本期应处理的有效Gap × 30
 *
 * "有效Gap"定义（三层条件，缺一不可）：
 *   1. include_in_denominator = TRUE（排除事件型/结果型规则）
 *   2. 归属该医生责任范围（通过 persona → doctor 关联）
 *   3. 本考核期应处理（dueDate 在本月 OR 状态为 OVERDUE 且未关闭）
 *
 * 分子 = 上述有效Gap中 status=CLOSED 的数量
 *
 * ⚠️ 口径：芹芹确认 2026-04-10，审阅修正 2026-04-10
 */
private void calculateB2(KpiScoreItem item, String doctorKey, String period, int weight) {
    List<String> personaKeys = getPersonaKeysForDoctor(doctorKey);
    YearMonth ym = YearMonth.parse(period);
    LocalDate periodStart = ym.atDay(1);
    LocalDate periodEnd = ym.atEndOfMonth();

    // 预加载所有 include_in_denominator=TRUE 的 gapCode 集合
    Set<String> denominatorGapCodes = gapDefRepo.findByIncludeInDenominatorTrue().stream()
        .map(CareGapDef::getGapCode)
        .collect(Collectors.toSet());

    int denominator = 0;
    int numerator = 0;

    for (String pk : personaKeys) {
        List<CareGapInstance> instances = gapRepo.findByPersonaKey(pk);
        for (CareGapInstance inst : instances) {
            // 条件1: 规则定义层 — include_in_denominator = TRUE
            if (!denominatorGapCodes.contains(inst.getGapCode())) continue;

            // 条件2: 归属该医生 — 已通过 personaKeys 过滤（persona→doctor 关联）

            // 条件3: 本考核期应处理
            //   - dueDate 在本月范围内，OR
            //   - 状态为 OVERDUE（逾期未关闭，属于当期责任）
            boolean isDueThisPeriod = inst.getDueDate() != null
                && !inst.getDueDate().isBefore(periodStart)
                && !inst.getDueDate().isAfter(periodEnd);
            boolean isOverdue = "OVERDUE".equals(inst.getStatus());
            boolean isClosedThisPeriod = "CLOSED".equals(inst.getStatus())
                && inst.getClosedAt() != null
                && !inst.getClosedAt().toLocalDate().isBefore(periodStart)
                && !inst.getClosedAt().toLocalDate().isAfter(periodEnd);

            if (!isDueThisPeriod && !isOverdue && !isClosedThisPeriod) continue;

            // 跳过 EXEMPT / WAIVED（不进分母）
            if ("EXEMPT".equals(inst.getStatus()) || "WAIVED".equals(inst.getStatus())) continue;

            denominator++;
            if ("CLOSED".equals(inst.getStatus())) {
                numerator++;
            }
        }
    }

    double rate = denominator > 0 ? (double) numerator / denominator : 1.0;
    item.setNumerator(numerator);
    item.setDenominator(denominator);
    item.setRawRate(BigDecimal.valueOf(rate).setScale(2, RoundingMode.HALF_UP));
    item.setWeightedScore(rate * weight);
    item.setDetailJson("{\"denominatorGapCodes\":" + denominatorGapCodes.size()
        + ",\"filteredByPeriod\":true,\"filteredByDef\":true}");
}
```

**需新增依赖**：`CareGapDefRepository gapDefRepo`（注入到 KpiCalculationService），需要新增方法：
```java
// CareGapDefRepository 新增
List<CareGapDef> findByIncludeInDenominatorTrue();
```

#### b3 服务质量（20% = 证据链合规 12% + 满意度 8%→挂起）

> **⚠️ 芹芹审阅修正 — 方案A（保守型）**：
> - 证据链合规 12%：真实计算，计入总分
> - 满意度 8%：评价系统未接入前**挂起不计入总分**
> - 总分上限暂时 92（= 100 - 8），展示时按 `actualScore / 92 × 100` 折算
> - 不允许用写死默认值（0.7 / 0.8）进入总分

```java
/**
 * b3 = 证据链合规率 × 12
 *    + 满意度（试点期挂起，不计入总分）
 *
 * 证据链合规定义：
 *   该医生本月完成的 FollowupTask 中，有完整证据链的比例
 *   "完整证据链" = 有 GPS 定位 + 有服务时长 + 有音频记录
 *   数据源：doctor_settlements 的 evidence_gps / evidence_photo 字段
 *
 * 满意度部分：
 *   试点期不计入总分（无评价系统），标记为 provisional_score
 *   在 detail_json 中单独列示，只展示不计分
 *
 * ⚠️ 口径：芹芹确认 2026-04-10，审阅修正 2026-04-10（方案A）
 */
private void calculateB3(KpiScoreItem item, String doctorKey, String period, int weight) {
    // === 证据链合规（12%）：真实计算 ===
    // 从 doctor_settlements 统计该医生本月有证据链的结算记录比例
    // evidence_gps=true AND evidence_photo>0 视为"证据完整"
    long totalSettlements = settlementRecordRepo.countByDoctorKeyAndPeriod(doctorKey, period);
    long evidenceComplete = settlementRecordRepo.countEvidenceCompleteByDoctorKeyAndPeriod(doctorKey, period);
    double evidenceRate = totalSettlements > 0 ? (double) evidenceComplete / totalSettlements : 0.0;

    // 证据链得分 = evidenceRate × 12
    double evidenceScore = evidenceRate * 12;

    // === 满意度（8%）：试点期挂起 ===
    // 不计入总分，仅记录在 detail_json 中
    // 当评价系统接入后，取消挂起，改为真实计算
    double satisfactionRate = 0.0; // 挂起 = 不计分
    double satisfactionScore = 0.0; // 不计入 weightedScore

    // 总分 = 只算证据链部分
    item.setNumerator((int) evidenceComplete);
    item.setDenominator((int) totalSettlements);
    item.setRawRate(BigDecimal.valueOf(evidenceRate).setScale(2, RoundingMode.HALF_UP));
    item.setWeightedScore(evidenceScore); // 只有 12 分上限，满意度 8 分挂起

    item.setDetailJson("{\"evidenceRate\":" + round2(evidenceRate)
        + ",\"evidenceScore\":" + round2(evidenceScore)
        + ",\"satisfactionRate\":null"
        + ",\"satisfactionScore\":0"
        + ",\"satisfactionStatus\":\"SUSPENDED\""
        + ",\"suspendedWeight\":8"
        + ",\"activeWeight\":12}");
}
```

**b3 对总分的影响**：
- 满意度 8% 挂起后，五维合计可用权重 = 92（不是 100）
- KpiCalculationService 在汇总 totalScore 后，需按比例折算：`displayScore = rawTotal / 92 × 100`
- 折算逻辑在 `calculate()` 主方法中处理（见下方更新）

**需新增依赖**：`DoctorSettlementRepository`（或复用 V59 对应的 repository），需要新增方法：
```java
long countByDoctorKeyAndPeriod(String doctorKey, String period);
long countEvidenceCompleteByDoctorKeyAndPeriod(String doctorKey, String period);
// evidence_complete = evidence_gps = TRUE AND evidence_photo > 0
```

#### b4 及时性（15%）

```java
/**
 * b4 = 按时完成任务率 × 15
 * 按时 = lastVisitDate <= dueDate
 * ⚠️ 口径：芹芹确认 2026-04-10
 */
private void calculateB4(KpiScoreItem item, String doctorKey, String period, int weight) {
    long timelyCompleted = followupTaskRepo.countTimelyCompletedByDoctorKey(doctorKey);
    long totalCompleted = followupTaskRepo.countByDoctorKeyAndStatus(doctorKey, "completed");

    double rate = totalCompleted > 0 ? (double) timelyCompleted / totalCompleted : 1.0;
    item.setNumerator((int) timelyCompleted);
    item.setDenominator((int) totalCompleted);
    item.setRawRate(BigDecimal.valueOf(rate).setScale(2, RoundingMode.HALF_UP));
    item.setWeightedScore(rate * weight);
}
```

#### b5 临床结果（10% = 血压达标 4% + HbA1c 达标 3% + 再入院率反向 3%）

> **⚠️ 芹芹审阅修正**：无数据 ≠ 满分。无数据的子项从权重中剔除，按已启用子项折算。
> 否则会鼓励"不接数、不测量"——管得越细反而分越低，数据缺失反而满分。

```java
/**
 * b5 = 按已启用子项折算
 *
 * 三个子项各自独立判定是否有数据：
 *   - 血压达标率（4%）：有 HTN_CONTROLLED CFE → 真实计算；无 → 剔除
 *   - HbA1c达标率（3%）：有 DM_CONTROLLED CFE → 真实计算；无 → 剔除
 *   - 再入院率反向（3%）：有住院数据 → 真实计算；无 → 剔除
 *
 * 折算逻辑：
 *   enabledWeight = 有数据的子项权重之和（0~10）
 *   rawScore = 有数据子项的加权得分之和
 *   如果 enabledWeight > 0：weightedScore = rawScore（直接用）
 *   如果 enabledWeight = 0：weightedScore = 0，同时标记 b5 为 SUSPENDED
 *     → b5 的 10% 权重也需要从总分折算分母中剔除
 *
 * ⚠️ 口径：芹芹确认 2026-04-10，审阅修正 2026-04-10
 */
private void calculateB5(KpiScoreItem item, String doctorKey, String period, int weight) {
    List<String> personaKeys = getPersonaKeysForDoctor(doctorKey);

    int htnTotal = 0, htnControlled = 0;
    int dmTotal = 0, dmControlled = 0;
    // 再入院率：当前无住院数据源，readmitTotal 始终为 0
    int readmitTotal = 0;

    for (String pk : personaKeys) {
        var snapshots = cfeRepo.findByPersonaKey(pk);
        for (var snap : snapshots) {
            if ("HTN_CONTROLLED".equals(snap.getFeatureKey())) {
                htnTotal++;
                if (Boolean.TRUE.equals(snap.getFeatureValue())) htnControlled++;
            }
            if ("DM_CONTROLLED".equals(snap.getFeatureKey())) {
                dmTotal++;
                if (Boolean.TRUE.equals(snap.getFeatureValue())) dmControlled++;
            }
        }
    }

    // 按子项判定数据可用性
    double score = 0;
    int enabledWeight = 0;      // 有数据的子项权重之和
    int suspendedWeight = 0;    // 无数据的子项权重之和

    // 血压达标（4%）
    double bpRate = -1; // -1 表示无数据
    if (htnTotal > 0) {
        bpRate = (double) htnControlled / htnTotal;
        score += bpRate * 4;
        enabledWeight += 4;
    } else {
        suspendedWeight += 4;
    }

    // HbA1c 达标（3%）
    double hba1cRate = -1;
    if (dmTotal > 0) {
        hba1cRate = (double) dmControlled / dmTotal;
        score += hba1cRate * 3;
        enabledWeight += 3;
    } else {
        suspendedWeight += 3;
    }

    // 再入院率反向（3%）
    double readmitRate = -1;
    if (readmitTotal > 0) {
        readmitRate = 0.0; // TODO: 从住院数据真实统计
        score += (1 - readmitRate) * 3;
        enabledWeight += 3;
    } else {
        suspendedWeight += 3;
    }

    item.setNumerator(enabledWeight);   // 复用：已启用权重
    item.setDenominator(weight);         // 总权重
    item.setWeightedScore(score);        // 只算有数据部分
    item.setRawRate(enabledWeight > 0
        ? BigDecimal.valueOf(score / enabledWeight).setScale(2, RoundingMode.HALF_UP)
        : BigDecimal.ZERO);

    item.setDetailJson("{\"bpControlRate\":" + (bpRate >= 0 ? round2(bpRate) : "null")
        + ",\"hba1cControlRate\":" + (hba1cRate >= 0 ? round2(hba1cRate) : "null")
        + ",\"readmitRate\":" + (readmitRate >= 0 ? round2(readmitRate) : "null")
        + ",\"enabledWeight\":" + enabledWeight
        + ",\"suspendedWeight\":" + suspendedWeight
        + ",\"status\":\"" + (enabledWeight > 0 ? "PARTIAL" : "SUSPENDED") + "\"}");
}

private double round2(double v) {
    return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP).doubleValue();
}
```

#### 辅助方法

```java
/**
 * 获取医生负责的所有居民 personaKey 列表
 * S23-D 后 health_profiles 有 doctor_key 列，直接查
 */
private List<String> getPersonaKeysForDoctor(String doctorKey) {
    return healthProfileRepo.findByDoctorKey(doctorKey).stream()
        .map(hp -> hp.getPersonaKey())
        .toList();
}
```

---

### S24-C: ShadowSettlementService — 影子结算（只出档位/排名，不出金额）

> **⚠️ 芹芹审阅修正**：SHADOW 阶段不输出拟支付金额。只输出排名、得分、档位。
> 原因：b3/b5 口径成熟度低，直接金额化会误导管理层。金额模拟推到下个 Sprint。

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/kpi/ShadowSettlementService.java`

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class ShadowSettlementService {

    private final KpiScoreRepository scoreRepo;
    private final SettlementCalculationRepository settlementRepo;

    /**
     * 影子结算 — SHADOW 阶段只出档位/排名，不出金额
     *
     * 档位规则（芹芹审阅修正）：
     *   A 档：总分 ≥ 85（优秀）
     *   B 档：总分 ≥ 70（良好）
     *   C 档：总分 ≥ 55（达标）
     *   D 档：总分 < 55（待改进）
     *
     * ⚠️ 不计算 settlement_amount（金额列保持 0）
     * ⚠️ 切换 LIVE 需芹芹手动审批
     */
    @Transactional
    public SettlementCalculation calculateSettlement(String doctorKey, String periodMonth) {
        KpiScore kpiScore = scoreRepo.findByDoctorKeyAndPeriodMonth(doctorKey, periodMonth)
            .orElseThrow(() -> new RuntimeException("KPI score not found for " + doctorKey + " / " + periodMonth));

        // 如果已有该期记录，先删除（支持重算）
        settlementRepo.findByDoctorKeyAndPeriodMonth(doctorKey, periodMonth)
            .ifPresent(existing -> settlementRepo.delete(existing));

        // 确定档位
        String tier = determineTier(kpiScore.getTotalScore().doubleValue());

        // 计算排名（在同期所有医生中的排位）
        List<KpiScore> allScores = scoreRepo.findByPeriodMonthOrderByTotalScoreDesc(periodMonth);
        int rank = 1;
        for (KpiScore s : allScores) {
            if (s.getDoctorKey().equals(doctorKey)) break;
            rank++;
        }

        SettlementCalculation calc = new SettlementCalculation();
        calc.setDoctorKey(doctorKey);
        calc.setPeriodMonth(periodMonth);
        calc.setKpiScoreId(kpiScore.getId());
        calc.setKpiTotalScore(kpiScore.getTotalScore());
        calc.setScoreTier(tier);
        calc.setRankInPeriod(rank);
        calc.setTotalDoctors(allScores.size());

        // SHADOW 阶段：金额相关字段全部为 0
        calc.setBaseAmount(0);
        calc.setPerformancePool(0);
        calc.setPerformanceRatio(BigDecimal.ZERO);
        calc.setSettlementAmount(0);
        calc.setSettlementMode("SHADOW");

        // 口径成熟度标记
        int activeWeight = kpiScore.getActiveWeight() != null ? kpiScore.getActiveWeight() : 100;
        calc.setMaturityLabel(activeWeight >= 85 ? "HIGH" : activeWeight >= 70 ? "MEDIUM" : "LOW");

        calc.setCalculatedAt(LocalDateTime.now());

        return settlementRepo.save(calc);
    }

    private String determineTier(double totalScore) {
        if (totalScore >= 85) return "A";
        if (totalScore >= 70) return "B";
        if (totalScore >= 55) return "C";
        return "D";
    }
}
```

**settlement_calculations 表需新增字段**（更新 V69）：

```sql
-- 在 settlement_calculations 表新增
    score_tier      VARCHAR(5),                         -- A/B/C/D
    rank_in_period  INT,                                -- 同期排名
    total_doctors   INT,                                -- 同期医生总数
    maturity_label  VARCHAR(10) DEFAULT 'LOW',          -- HIGH/MEDIUM/LOW 口径成熟度
```
```

---

### S24-D: Admin API + 月度定时任务

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiAdminController.java`

```java
@RestController
@RequestMapping("/admin/kpi")
@RequiredArgsConstructor
public class KpiAdminController {

    private final KpiCalculationService kpiService;
    private final ShadowSettlementService settlementService;
    private final KpiScoreRepository scoreRepo;
    private final SettlementCalculationRepository settlementRepo;
    private final DoctorProfileRepository doctorRepo;

    // ====== 计算 ======

    // 手动触发单医生 KPI 计算（支持重算：同 doctor+period 会覆盖旧记录）
    @PostMapping("/{doctorKey}/calculate")
    public ApiResponse<Map<String, Object>> calculate(
            @PathVariable String doctorKey,
            @RequestParam(defaultValue = "") String period) {
        String periodMonth = period.isBlank() ? YearMonth.now().toString() : period;
        KpiScore score = kpiService.calculate(doctorKey, periodMonth);
        settlementService.calculateSettlement(doctorKey, periodMonth);
        return ApiResponse.ok(Map.of("doctorKey", doctorKey, "period", periodMonth,
            "totalScore", score.getTotalScore(), "activeWeight", score.getActiveWeight(),
            "tier", score.getScoreTier(), "mode", score.getSettlementMode()));
    }

    // 手动触发全部医生 KPI 批量计算（支持重算/回溯任意月份）
    @PostMapping("/calculate-all")
    public ApiResponse<Map<String, Object>> calculateAll(
            @RequestParam(defaultValue = "") String period) {
        String periodMonth = period.isBlank() ? YearMonth.now().toString() : period;
        List<DoctorProfile> doctors = doctorRepo.findAll();
        int calculated = 0;
        for (DoctorProfile doc : doctors) {
            try {
                kpiService.calculate(doc.getDoctorKey(), periodMonth);
                settlementService.calculateSettlement(doc.getDoctorKey(), periodMonth);
                calculated++;
            } catch (Exception e) {
                log.warn("KPI calc failed for {}: {}", doc.getDoctorKey(), e.getMessage());
            }
        }
        return ApiResponse.ok(Map.of("calculated", calculated, "period", periodMonth));
    }

    // ====== 查询 ======

    // 查看 KPI 得分历史
    @GetMapping("/{doctorKey}/scores")
    public ApiResponse<List<KpiScore>> getScores(@PathVariable String doctorKey) {
        return ApiResponse.ok(scoreRepo.findByDoctorKeyOrderByPeriodMonthDesc(doctorKey));
    }

    // ⚠️ 芹芹审阅新增：KPI 明细解释接口
    // "为什么这个医生 82 分？b2 扣了多少？哪些 gap 没关？"
    @GetMapping("/{doctorKey}/scores/{period}/items")
    public ApiResponse<Map<String, Object>> getScoreItems(
            @PathVariable String doctorKey,
            @PathVariable String period) {
        KpiScore score = scoreRepo.findByDoctorKeyAndPeriodMonth(doctorKey, period)
            .orElseThrow(() -> new RuntimeException("Score not found"));
        List<KpiScoreItem> items = scoreItemRepo.findByKpiScoreId(score.getId());

        List<Map<String, Object>> itemDetails = items.stream().map(item -> {
            Map<String, Object> m = new HashMap<>();
            m.put("metricCode", item.getMetricCode());
            m.put("rawRate", item.getRawRate());
            m.put("weightedScore", item.getWeightedScore());
            m.put("numerator", item.getNumerator());
            m.put("denominator", item.getDenominator());
            m.put("detail", item.getDetailJson());
            return m;
        }).toList();

        return ApiResponse.ok(Map.of(
            "doctorKey", doctorKey,
            "period", period,
            "totalScore", score.getTotalScore(),
            "activeWeight", score.getActiveWeight(),
            "tier", score.getScoreTier() != null ? score.getScoreTier() : "",
            "mode", score.getSettlementMode(),
            "items", itemDetails
        ));
    }

    // 查看影子结算（档位/排名）
    @GetMapping("/{doctorKey}/settlements")
    public ApiResponse<List<SettlementCalculation>> getSettlements(@PathVariable String doctorKey) {
        return ApiResponse.ok(settlementRepo.findByDoctorKeyOrderByPeriodMonthDesc(doctorKey));
    }

    // ⚠️ 芹芹审阅新增：同期排行榜
    @GetMapping("/rankings/{period}")
    public ApiResponse<List<Map<String, Object>>> getRankings(@PathVariable String period) {
        List<SettlementCalculation> calcs = settlementRepo.findByPeriodMonthOrderByKpiTotalScoreDesc(period);
        List<Map<String, Object>> rankings = calcs.stream().map(c -> Map.<String, Object>of(
            "rank", c.getRankInPeriod(),
            "doctorKey", c.getDoctorKey(),
            "totalScore", c.getKpiTotalScore(),
            "tier", c.getScoreTier() != null ? c.getScoreTier() : "",
            "maturity", c.getMaturityLabel() != null ? c.getMaturityLabel() : "LOW"
        )).toList();
        return ApiResponse.ok(rankings);
    }
}
```

**月度定时任务**：

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiMonthlyScheduler.java`

```java
@Slf4j
@Component
@RequiredArgsConstructor
public class KpiMonthlyScheduler {

    private final KpiCalculationService kpiService;
    private final ShadowSettlementService settlementService;
    private final DoctorProfileRepository doctorRepo;

    // 每月 1 号凌晨 3:07 计算上月 KPI
    @Scheduled(cron = "0 7 3 1 * *")
    public void monthlyKpiCalculation() {
        String lastMonth = YearMonth.now().minusMonths(1).toString();
        log.info("[KpiScheduler] Starting monthly KPI calculation for period {}", lastMonth);

        List<DoctorProfile> doctors = doctorRepo.findAll();
        int success = 0, failed = 0;

        for (DoctorProfile doc : doctors) {
            try {
                kpiService.calculate(doc.getDoctorKey(), lastMonth);
                settlementService.calculateSettlement(doc.getDoctorKey(), lastMonth);
                success++;
            } catch (Exception e) {
                log.error("[KpiScheduler] Failed for {}: {}", doc.getDoctorKey(), e.getMessage());
                failed++;
            }
        }

        log.info("[KpiScheduler] Completed: {} success, {} failed", success, failed);
    }
}
```

---

### S24-E: JPA 实体 + Repository

**新文件**（6 个实体/仓库）：

`backend/src/main/java/com/hgi/healtharchive/domain/kpi/`

| 文件 | 职责 |
|---|---|
| `KpiMetric.java` | kpi_metrics 表实体 |
| `KpiMetricRepository.java` | `findByEnabledTrue()` |
| `KpiScore.java` | kpi_scores 表实体 |
| `KpiScoreRepository.java` | `findByDoctorKeyAndPeriodMonth()` / `findByDoctorKeyOrderByPeriodMonthDesc()` |
| `KpiScoreItem.java` | kpi_score_items 表实体 |
| `KpiScoreItemRepository.java` | `findByKpiScoreId()` |
| `SettlementCalculation.java` | settlement_calculations 表实体 |
| `SettlementCalculationRepository.java` | `findByDoctorKeyOrderByPeriodMonthDesc()` |

**HealthProfileRepository 需新增**（S23-D 已加 `findByDoctorKey`，还需加）：

```java
long countByDoctorKey(String doctorKey);
```

---

## 执行依赖关系

```
S24-A (V69 migration) ──→ S24-E (实体/仓库)
                       ──→ S24-B (KPI 计算引擎)
                       ──→ S24-C (影子结算)
                       ──→ S24-D (Admin API + 定时任务)
```

实际执行建议：
1. **S24-A + S24-E** 一起做（建表 + 实体）
2. **S24-B**（核心计算引擎）
3. **S24-C**（影子结算，依赖 S24-B 的 KpiScore）
4. **S24-D**（API + 定时任务，依赖 S24-B + S24-C）

---

## 不做（明确排除）

| 项 | 原因 |
|---|---|
| 替换 AdminDashboardService 旧权重 | 两套并行，旧仪表盘保持不动 |
| 照护师 KPI 统一 | 已有独立体系（ltc_caregiver_kpi），后续对齐 |
| 团队 KPI 统一 | med_team_kpi 保持不动 |
| 前端 KPI 新页面 | S24 只做后端引擎，前端展示后续 Sprint |
| LIVE 结算模式 | 只做 SHADOW，LIVE 需芹芹手动审批 |
| 影子金额模拟 | SHADOW 只出档位/排名，金额模拟推到下个 Sprint |
| b3 满意度计入总分 | 试点期挂起（8%），等评价系统接入 |
| b5 检验数据对接 | 依赖 HIS 接口，当前用 CFE 快照；无数据不计分不给满分 |
| 再入院率计算 | 需要住院数据源，无数据该子项权重剔除 |

---

## 文件改动清单

| # | 任务 | 文件 | 改动 | 新/改 |
|---|---|---|---|---|
| 1 | S24-A | `V69__kpi_engine_tables.sql` | 4 张表（含新增字段）+ 种子数据 | 新建 |
| 2 | S24-E | `KpiMetric.java` + Repository | 实体+仓库 | 新建 |
| 3 | S24-E | `KpiScore.java` + Repository | 实体+仓库（含 activeWeight/rawScore/scoreTier） | 新建 |
| 4 | S24-E | `KpiScoreItem.java` + Repository | 实体+仓库（含 deleteByKpiScoreId） | 新建 |
| 5 | S24-E | `SettlementCalculation.java` + Repository | 实体+仓库（含 tier/rank/maturity） | 新建 |
| 6 | S24-B | `KpiCalculationService.java` | 五维计算引擎 + 权重折算 + 重算支持 | 新建 |
| 7 | S24-C | `ShadowSettlementService.java` | 影子结算（档位/排名，不出金额） | 新建 |
| 8 | S24-D | `KpiAdminController.java` | Admin API（含明细接口+排行榜+重算） | 新建 |
| 9 | S24-D | `KpiMonthlyScheduler.java` | 月度定时任务 | 新建 |
| 10 | S24-E | `HealthProfileRepository.java` | 新增 countByDoctorKey | 改 |
| 11 | S24-B | `CareGapDefRepository.java` | 新增 findByIncludeInDenominatorTrue | 改 |
| 12 | S24-B | `KpiScoreRepository.java` | 新增 findByPeriodMonthOrderByTotalScoreDesc | 新建 |

---

## 预期效果

| 指标 | S23 后 | S24 后 |
|---|---|---|
| L3 业务闭环 | ~72% | **~80%** |
| KPI 计算 | 硬编码 4 维 | **五维真实计算 + 权重折算** |
| 结算模式 | 种子数据 | **SHADOW（档位/排名，不出金额）** |
| b1 服务执行率 | 无 | **真实统计**（口径 HIGH） |
| b2 缺口关闭率 | 无 | **规则口径真实统计**（include_in_denominator + 当期过滤） |
| b3 服务质量 | 无 | 证据链 12% 真实 / 满意度 8% **挂起** |
| b4 及时性 | 无 | **真实统计**（口径 HIGH） |
| b5 临床结果 | 无 | **有数据算真实，无数据不计分** / 权重折算 |
| 明细解释 | 无 | **每维度 numerator/denominator/detail** |
| 重算能力 | 无 | **任意医生+月份可重算** |
| 排行榜 | 无 | **同期排名+档位** |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 登录
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 4. 验证 KPI 指标配置
curl -s http://localhost:8080/api/v1/admin/kpi/metrics \
  -H "Authorization: Bearer $ADMIN_TOKEN" 2>/dev/null || echo "endpoint not yet available"

# 5. 手动触发 KPI 计算
curl -s -X POST "http://localhost:8080/api/v1/admin/kpi/doc_main/calculate?period=2026-04" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin)
data = d.get('data', d)
print('totalScore:', data.get('totalScore'), '| mode:', data.get('mode'))
"

# 6. 查看 KPI 得分明细（⚠️ 芹芹审阅新增的核心接口）
curl -s "http://localhost:8080/api/v1/admin/kpi/doc_main/scores/2026-04/items" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data', {})
print(f\"total={d.get('totalScore')} active={d.get('activeWeight')}% tier={d.get('tier')} mode={d.get('mode')}\")
for item in d.get('items', []):
    print(f\"  {item.get('metricCode')}: rate={item.get('rawRate')} score={item.get('weightedScore')} ({item.get('numerator')}/{item.get('denominator')})\")
    if item.get('detail'): print(f\"    detail: {item.get('detail')}\")
"

# 7. 查看影子结算（档位/排名，不应有金额）
curl -s "http://localhost:8080/api/v1/admin/kpi/doc_main/settlements" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
for s in data:
    print(f\"period={s.get('periodMonth')} tier={s.get('scoreTier')} rank={s.get('rankInPeriod')}/{s.get('totalDoctors')} maturity={s.get('maturityLabel')} amount={s.get('settlementAmount')}(should be 0)\")
"

# 8. 批量计算全部医生
curl -s -X POST "http://localhost:8080/api/v1/admin/kpi/calculate-all?period=2026-04" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data', {})
print('calculated:', d.get('calculated'), '| period:', d.get('period'))
"

# 8.5 查看排行榜
curl -s "http://localhost:8080/api/v1/admin/kpi/rankings/2026-04" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
for r in data:
    print(f\"#{r.get('rank')} {r.get('doctorKey')}: {r.get('totalScore')} tier={r.get('tier')} maturity={r.get('maturity')}\")
"

# 8.6 重算验证（同一医生同期再次计算，应覆盖旧记录）
curl -s -X POST "http://localhost:8080/api/v1/admin/kpi/doc_main/calculate?period=2026-04" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data', {})
print('recalc: total=', d.get('totalScore'), 'active=', d.get('activeWeight'), 'tier=', d.get('tier'))
"

# 9. 前端 build 回归
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 10. 四端登录回归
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

### S24 Walk-through（芹芹人工验证）

#### KPI 计算

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 手动触发 doc_main 的 2026-04 KPI 计算 | 返回总分（0-100 折算后），mode=SHADOW，有 activeWeight |
| 2 | 查看 doc_main 的评分明细（/items 接口） | 5 个维度各有 rawRate + weightedScore + numerator/denominator |
| 3 | b1 服务执行率 | 基于 FollowupTask 真实统计 |
| 4 | b2 缺口关闭率 | **必须只统计 include_in_denominator=TRUE 的规则 + 当期实例** |
| 5 | b3 服务质量 | 证据链 12% 有真实数据；满意度标记 SUSPENDED，不计入总分 |
| 6 | b4 及时性 | 基于 lastVisitDate <= dueDate 真实统计 |
| 7 | b5 临床结果 | **有 CFE 数据的子项算真实，无数据的子项不计分**（不给满分） |
| 8 | activeWeight | 应 < 100（至少 -8 满意度；b5 无数据子项也扣除） |
| 9 | totalScore 折算 | = rawTotal / activeWeight × 100，不是 rawTotal 直接用 |

#### 影子结算

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 触发 doc_main 的结算计算 | settlementMode=SHADOW，有 tier/rank，**settlement_amount=0** |
| 2 | 检查 score_tier | A/B/C/D 档位，基于折算后总分 |
| 3 | 检查 maturity_label | 应为 LOW 或 MEDIUM（因 b3/b5 数据不全） |
| 4 | 检查金额字段 | base_amount=0, performance_pool=0, settlement_amount=0 |
| 5 | 是否有 LIVE 模式记录 | 不应该有——LIVE 需要芹芹手动审批切换 |

#### 重算/回溯

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 同一医生同一月份再次 calculate | 覆盖旧记录，不产生重复行 |
| 2 | calculate-all 对历史月份 | 可传入任意 period（如 2026-03），全量回溯 |

#### 明细解释

| # | 检查项 | 预期 |
|---|---|---|
| 1 | GET /scores/{period}/items | 返回每维度 numerator/denominator/detail |
| 2 | b2 detail | 包含 denominatorGapCodes 数量，确认走了规则口径 |
| 3 | b3 detail | 满意度标记 SUSPENDED，satisfactionScore=0 |
| 4 | b5 detail | 无数据子项显示 null，enabledWeight < 10 |

#### 排行榜

| # | 检查项 | 预期 |
|---|---|---|
| 1 | GET /rankings/2026-04 | 3 个医生按总分降序，各有 tier + maturity |
| 2 | 批量计算全部医生 | 3 个医生全部有 KPI 得分，分数不应完全相同 |
