package com.hgi.healtharchive.domain.kpi.doctor;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultRepository;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.lab.LabResultRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 家医 KPI 10 子项计算器集合。
 *
 * 规则源：frontend/rules/18-doctor-kpi-rules.md（2026-04-18 芹芹拍板）。
 * 批 2 实现状态：
 *   A1 近似  — 按 CareGapDef.disease_category IN (DM/HTN/LIPID) 且 gap_type=CHECK 的 gap 关闭率
 *   A2 近似  — 最近 90d/180d lab_results 有值的 persona 比率（window 复用 CareGap 周期）
 *   A3 占位  — PDC 表 Entity 未建，留批 2b
 *   B1 真实  — 全量 CareGap CLOSED / (OPEN+CLOSED+OVERDUE)
 *   B2 真实  — 本月逾期关闭比例
 *   C1 真实  — 首响 ≤ 24h（created→lastVisit）
 *   C2 真实  — countTimelyCompletedByDoctorKey / completed 总数
 *   D1 过渡  — status='completed' / 全量（Q-final β 方案）
 *   D2/E 占位 — Round 2 返 0
 */
@Component
@RequiredArgsConstructor
public class DoctorKpiCalculators {

    private final HealthProfileRepository healthProfileRepo;
    private final CareGapInstanceRepository gapRepo;
    private final CareGapDefRepository gapDefRepo;
    private final FollowupTaskRepository followupTaskRepo;
    private final LabResultRepository labRepo;
    private final CfeFeatureResultRepository cfeRepo;

    /** A 维识别的病种 — Round 2 只算 DM/HTN/LIPID，其他 N/A */
    private static final Set<String> DISEASE_IN_SCOPE = Set.of("DM", "HTN", "LIPID");

    /** A2 可评估 window（天）— 复用 CareGap 周期（HbA1c 90d / LDL 180d） */
    private static final int HBA1C_WINDOW_DAYS = 90;
    private static final int LDL_WINDOW_DAYS = 180;

    /** C1 首响 SLA — 文档"如 24h" */
    private static final int FIRST_RESPONSE_SLA_HOURS = 24;

    public CalculationResult calculate(DoctorKpiMetric metric, String doctorKey, YearMonth period) {
        return switch (metric) {
            case A1_CHECK_COMPLETION    -> calcA1CheckCompletion(doctorKey, period);
            case A2_EVALUABLE_RATE      -> calcA2EvaluableRate(doctorKey, period);
            case A3_PDC                 -> calcA3Pdc(doctorKey, period);
            case B1_GAP_CLOSURE         -> calcB1GapClosure(doctorKey, period);
            case B2_GAP_OVERDUE_CLOSURE -> calcB2GapOverdueClosure(doctorKey, period);
            case C1_FIRST_RESPONSE      -> calcC1FirstResponse(doctorKey, period);
            case C2_ON_TIME_COMPLETION  -> calcC2OnTimeCompletion(doctorKey, period);
            case D1_FOLLOWUP_COMPLETION -> calcD1FollowupCompletion(doctorKey, period);
            case D2_FOLLOWUP_QUALITY    -> calcD2FollowupQuality(doctorKey, period);
            case E_SATISFACTION         -> calcESatisfaction(doctorKey, period);
        };
    }

    // ═══════════════════════════════════════════════════════════════════
    // A 维：结果与关键检查（30 分 = 20 + 5 + 5）— Round 2 近似
    // ═══════════════════════════════════════════════════════════════════

    /**
     * A1 关键检查完成率 × 20 — 近似：disease_category IN (DM/HTN/LIPID) 的 gap CLOSED 占比。
     * Round 2 近似边界：用 CareGap 作为"关键检查"代理；Round 3 切 lab_results 直接聚合。
     */
    private CalculationResult calcA1CheckCompletion(String doctorKey, YearMonth period) {
        List<String> personaKeys = personasForDoctor(doctorKey);
        Set<String> inScopeGapCodes = inScopeDiseaseGapCodes();
        if (personaKeys.isEmpty() || inScopeGapCodes.isEmpty()) {
            return CalculationResult.placeholder(DoctorKpiMetric.A1_CHECK_COMPLETION,
                    "no in-scope personas or disease gaps");
        }

        int denominator = 0;
        int numerator = 0;
        for (String personaKey : personaKeys) {
            for (CareGapInstance inst : gapRepo.findByPersonaKey(personaKey)) {
                if (!inScopeGapCodes.contains(inst.getGapCode())) continue;
                if ("EXEMPT".equals(inst.getStatus()) || "WAIVED".equals(inst.getStatus())) continue;
                denominator++;
                if ("CLOSED".equals(inst.getStatus())) numerator++;
            }
        }
        return buildResult(DoctorKpiMetric.A1_CHECK_COMPLETION, numerator, denominator,
                "{\"metric\":\"a1_checkCompletion\",\"mode\":\"approximate-by-caregap\",\"diseases\":\"DM/HTN/LIPID\"}");
    }

    /**
     * A2 结果可评估率 × 5 — lab_results 在 window 内有值的 persona 数 / 有 DM/HTN/LIPID 病种的 persona 数。
     * window：HbA1c=90d / LDL=180d（复用 CareGap 周期，芹芹 Q-final-1 拍板）。
     * Round 2 边界：只看 HbA1c + LDL 两个代表指标；Round 3 扩 eGFR/BP 等。
     */
    private CalculationResult calcA2EvaluableRate(String doctorKey, YearMonth period) {
        List<String> personaKeys = personasForDoctor(doctorKey);
        if (personaKeys.isEmpty()) {
            return CalculationResult.placeholder(DoctorKpiMetric.A2_EVALUABLE_RATE, "no personas");
        }

        // 取月末作为 window cutoff 起点，向前推 N 天
        LocalDateTime periodEnd = period.atEndOfMonth().atTime(23, 59, 59);
        LocalDateTime hba1cCutoff = periodEnd.minusDays(HBA1C_WINDOW_DAYS);
        LocalDateTime ldlCutoff = periodEnd.minusDays(LDL_WINDOW_DAYS);

        int denominator = 0;
        int numerator = 0;
        for (String personaKey : personaKeys) {
            // 只统计"有 DM/HTN/LIPID 病种"的 persona（通过 care_gap_instances 反推）
            boolean hasInScopeDisease = gapRepo.findByPersonaKey(personaKey).stream()
                    .anyMatch(inst -> inScopeDiseaseGapCodes().contains(inst.getGapCode()));
            if (!hasInScopeDisease) continue;

            denominator++;
            boolean hba1cEvaluable = labRepo.existsByPersonKeyAndMetricCodeAndStatusAndMeasuredAtAfter(
                    personaKey, "HbA1c", "ACTIVE", hba1cCutoff);
            boolean ldlEvaluable = labRepo.existsByPersonKeyAndMetricCodeAndStatusAndMeasuredAtAfter(
                    personaKey, "LDL", "ACTIVE", ldlCutoff);
            if (hba1cEvaluable || ldlEvaluable) numerator++;
        }
        return buildResult(DoctorKpiMetric.A2_EVALUABLE_RATE, numerator, denominator,
                "{\"metric\":\"a2_evaluableRate\",\"windowDays\":{\"HbA1c\":90,\"LDL\":180}}");
    }

    /**
     * A3 PDC × 5 — 消费 CFE feature MED_ADHERENCE_GOOD（truth_state=TRUE 视为 PDC 达标）。
     *
     * 硬禁区合规（feedback #36 第 2 类 临床阈值）：
     *   差异化阈值（DM≥0.7 / HTN+CHD+LIPID≥0.8）已由 V151 通过 thresholdOverrides
     *   落在 cfe_feature_def 的 evaluation_json，CfeRuleEvaluator 按 perIcd 分桶判定。
     *   本 Calculator 只消费 truth_state 结果，不复制/不覆盖任何阈值。
     *
     * 分母边界（A 维 N/A 规则，Q-final-1 Q3 芹芹约束）：
     *   只统计"有 MED_ADHERENCE_GOOD feature 结果"的 persona；没有慢病药的 persona
     *   （feature 不产出）→ 不计入分母，避免被误扣分。
     */
    private CalculationResult calcA3Pdc(String doctorKey, YearMonth period) {
        List<String> personaKeys = personasForDoctor(doctorKey);
        if (personaKeys.isEmpty()) {
            return CalculationResult.placeholder(DoctorKpiMetric.A3_PDC, "no personas");
        }

        int denominator = 0;
        int numerator = 0;
        for (String personaKey : personaKeys) {
            java.util.Optional<CfeFeatureResult> adh = cfeRepo.findByPersonaKey(personaKey).stream()
                    .filter(f -> "MED_ADHERENCE_GOOD".equals(f.getFeatureCode()))
                    .findFirst();
            if (adh.isEmpty()) continue;   // 无慢病药 → 不进分母（N/A）
            denominator++;
            if ("TRUE".equalsIgnoreCase(adh.get().getTruthState())) {
                numerator++;
            }
        }
        return buildResult(DoctorKpiMetric.A3_PDC, numerator, denominator,
                "{\"metric\":\"a3_pdc\",\"source\":\"MED_ADHERENCE_GOOD feature\",\"thresholds\":\"V151(DM>=0.7,others>=0.8)\"}");
    }

    // ═══════════════════════════════════════════════════════════════════
    // B 维：CARE GAP 闭环（25 分 = 20 + 5）— Round 2 真实
    // ═══════════════════════════════════════════════════════════════════

    /** B1 Gap 关闭率 × 20 — 全量 Gap CLOSED / (OPEN+CLOSED+OVERDUE)，不区分病种 */
    private CalculationResult calcB1GapClosure(String doctorKey, YearMonth period) {
        List<String> personaKeys = personasForDoctor(doctorKey);
        LocalDate start = period.atDay(1);
        LocalDate end = period.atEndOfMonth();

        int denominator = 0;
        int numerator = 0;
        for (String personaKey : personaKeys) {
            for (CareGapInstance inst : gapRepo.findByPersonaKey(personaKey)) {
                if ("EXEMPT".equals(inst.getStatus()) || "WAIVED".equals(inst.getStatus())) continue;
                // 本期内 dueDate / 本期关闭 / 当前 OVERDUE 都计入
                boolean dueThisPeriod = inst.getDueDate() != null
                        && !inst.getDueDate().isBefore(start)
                        && !inst.getDueDate().isAfter(end);
                boolean closedThisPeriod = "CLOSED".equals(inst.getStatus())
                        && inst.getUpdatedAt() != null
                        && !inst.getUpdatedAt().toLocalDate().isBefore(start)
                        && !inst.getUpdatedAt().toLocalDate().isAfter(end);
                boolean overdue = "OVERDUE".equals(inst.getStatus());
                if (!dueThisPeriod && !closedThisPeriod && !overdue) continue;
                denominator++;
                if ("CLOSED".equals(inst.getStatus())) numerator++;
            }
        }
        return buildResult(DoctorKpiMetric.B1_GAP_CLOSURE, numerator, denominator,
                "{\"metric\":\"b1_gapClosure\",\"period\":\"" + period + "\"}");
    }

    /** B2 逾期 Gap 关闭率 × 5 — 本期内曾逾期的 Gap 中被关闭的比例 */
    private CalculationResult calcB2GapOverdueClosure(String doctorKey, YearMonth period) {
        List<String> personaKeys = personasForDoctor(doctorKey);
        LocalDate end = period.atEndOfMonth();

        int denominator = 0;
        int numerator = 0;
        for (String personaKey : personaKeys) {
            for (CareGapInstance inst : gapRepo.findByPersonaKey(personaKey)) {
                if ("EXEMPT".equals(inst.getStatus()) || "WAIVED".equals(inst.getStatus())) continue;
                // 曾逾期：dueDate < 期末，且当前是 OVERDUE 或 CLOSED
                boolean wasOverdue = inst.getDueDate() != null
                        && inst.getDueDate().isBefore(end)
                        && ("OVERDUE".equals(inst.getStatus()) || "CLOSED".equals(inst.getStatus()));
                if (!wasOverdue) continue;
                denominator++;
                if ("CLOSED".equals(inst.getStatus())) numerator++;
            }
        }
        return buildResult(DoctorKpiMetric.B2_GAP_OVERDUE_CLOSURE, numerator, denominator,
                "{\"metric\":\"b2_gapOverdueClosure\",\"period\":\"" + period + "\"}");
    }

    // ═══════════════════════════════════════════════════════════════════
    // C 维：任务时效（20 分 = 10 + 10）— Round 2 真实
    // ═══════════════════════════════════════════════════════════════════

    /** C1 首响及时率 × 10 — 任务 created 后 ≤ 24h 有 lastVisitDate 或 status 非 pending */
    private CalculationResult calcC1FirstResponse(String doctorKey, YearMonth period) {
        List<FollowupTask> monthTasks = followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(t -> t.getCreatedAt() != null && YearMonth.from(t.getCreatedAt()).equals(period))
                .toList();
        int denominator = monthTasks.size();
        long numerator = monthTasks.stream()
                .filter(t -> hasFirstResponseWithinSla(t, FIRST_RESPONSE_SLA_HOURS))
                .count();
        return buildResult(DoctorKpiMetric.C1_FIRST_RESPONSE, (int) numerator, denominator,
                "{\"metric\":\"c1_firstResponse\",\"slaHours\":" + FIRST_RESPONSE_SLA_HOURS + "}");
    }

    private boolean hasFirstResponseWithinSla(FollowupTask t, int slaHours) {
        if (t.getCreatedAt() == null) return false;
        LocalDateTime slaCutoff = t.getCreatedAt().plusHours(slaHours);
        // 近似规则：lastVisitDate 在 SLA 前 / 或 status 变为非 pending 时间用 createdAt 替代视同
        if (t.getLastVisitDate() != null
                && !t.getLastVisitDate().atStartOfDay().isAfter(slaCutoff)) {
            return true;
        }
        return !"pending".equals(t.getStatus()) && !"overdue".equals(t.getStatus());
    }

    /** C2 按时完成率 × 10 — completed 且 lastVisitDate ≤ dueDate */
    private CalculationResult calcC2OnTimeCompletion(String doctorKey, YearMonth period) {
        List<FollowupTask> monthCompleted = followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(t -> "completed".equals(t.getStatus()))
                .filter(t -> t.getDueDate() != null && YearMonth.from(t.getDueDate()).equals(period))
                .toList();
        int denominator = monthCompleted.size();
        long numerator = monthCompleted.stream()
                .filter(t -> t.getLastVisitDate() != null && t.getDueDate() != null
                        && !t.getLastVisitDate().isAfter(t.getDueDate()))
                .count();
        return buildResult(DoctorKpiMetric.C2_ON_TIME_COMPLETION, (int) numerator, denominator,
                "{\"metric\":\"c2_onTimeCompletion\"}");
    }

    // ═══════════════════════════════════════════════════════════════════
    // D 维：随访质量（15 分 = 10 + 5）— Round 2 过渡/占位
    // ═══════════════════════════════════════════════════════════════════

    /**
     * D1 随访完整率 × 10 分
     * Round 2 transitional metric, approximated by followup_tasks.status='completed' / total.
     * Will migrate to followup_completed + followup_complete_fields structured fields in Round 3+.
     */
    private CalculationResult calcD1FollowupCompletion(String doctorKey, YearMonth period) {
        List<FollowupTask> monthTasks = followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(t -> t.getDueDate() != null && YearMonth.from(t.getDueDate()).equals(period))
                .toList();
        int denominator = monthTasks.size();
        long numerator = monthTasks.stream()
                .filter(t -> "completed".equals(t.getStatus()))
                .count();
        return buildResult(DoctorKpiMetric.D1_FOLLOWUP_COMPLETION, (int) numerator, denominator,
                "{\"metric\":\"d1_followupCompletion\",\"mode\":\"transitional-status-completed\"}");
    }

    /**
     * D2 异常处理闭环率 × 5 分
     * Placeholder in Round 2, returns 0 until structured fields (has_abnormal / abnormal_handled) are populated.
     */
    private CalculationResult calcD2FollowupQuality(String doctorKey, YearMonth period) {
        return CalculationResult.placeholder(DoctorKpiMetric.D2_FOLLOWUP_QUALITY,
                "Round 2 placeholder: awaiting has_abnormal + abnormal_handled data population");
    }

    // ═══════════════════════════════════════════════════════════════════
    // E 维：居民满意度（10 分）— Round 2 占位，不参与归一化分母
    // ═══════════════════════════════════════════════════════════════════

    /**
     * E 满意度 × 10 分
     * Placeholder in Round 2, returns 0 until feedback collection (SMS sampling) is enabled.
     */
    private CalculationResult calcESatisfaction(String doctorKey, YearMonth period) {
        return CalculationResult.placeholder(DoctorKpiMetric.E_SATISFACTION,
                "Round 2 placeholder: awaiting SMS sampling + doctor_satisfaction_feedback data");
    }

    // ═══════════════════════════════════════════════════════════════════
    // 辅助 helpers
    // ═══════════════════════════════════════════════════════════════════

    private List<String> personasForDoctor(String doctorKey) {
        return healthProfileRepo.findByDoctorKey(doctorKey).stream()
                .map(HealthProfile::getPersonaKey)
                .toList();
    }

    /** 按 disease_category IN (DM/HTN/LIPID) 查出所有 gap_code 集合 — Round 2 A 维 scope */
    private Set<String> inScopeDiseaseGapCodes() {
        return DISEASE_IN_SCOPE.stream()
                .flatMap(d -> gapDefRepo.findByDiseaseCategoryOrderByGapCode(d).stream())
                .map(CareGapDef::getGapCode)
                .collect(Collectors.toSet());
    }

    private CalculationResult buildResult(DoctorKpiMetric metric, int num, int den, String detailJson) {
        if (den == 0) {
            // N/A 兜底：rate=null 语义用 0.00 + detailJson 注明；weightedScore=0 不拉低
            return new CalculationResult(
                    BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                    BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP),
                    0, 0,
                    detailJson.replaceFirst("\\}$", ",\"status\":\"NA\"}")
            );
        }
        double rate = (double) num / den;
        double weighted = rate * metric.weight();
        return new CalculationResult(
                BigDecimal.valueOf(rate).setScale(2, RoundingMode.HALF_UP),
                BigDecimal.valueOf(weighted).setScale(1, RoundingMode.HALF_UP),
                num,
                den,
                detailJson
        );
    }
}
