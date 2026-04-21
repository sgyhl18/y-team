package com.hgi.healtharchive.domain.kpi;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.admin.DoctorProfile;
import com.hgi.healtharchive.domain.admin.DoctorProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/admin/kpi")
@RequiredArgsConstructor
@Slf4j
public class KpiAdminController {

    private final KpiCalculationService kpiService;
    private final ShadowSettlementService settlementService;
    private final KpiMetricRepository metricRepo;
    private final KpiScoreRepository scoreRepo;
    private final KpiScoreItemRepository scoreItemRepo;
    private final SettlementCalculationRepository settlementRepo;
    private final DoctorProfileRepository doctorRepo;
    private final KpiDrillService kpiDrillService;
    private final com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiScheduler doctorKpiScheduler;

    @GetMapping("/metrics")
    public ApiResponse<List<KpiMetric>> getMetrics() {
        return ApiResponse.ok(metricRepo.findByEnabledTrueOrderByIdAsc());
    }

    @PostMapping("/{doctorKey}/calculate")
    public ApiResponse<Map<String, Object>> calculate(
            @PathVariable String doctorKey,
            @RequestParam(defaultValue = "") String period) {
        String periodMonth = period.isBlank() ? YearMonth.now().toString() : period;
        KpiScore score = kpiService.calculate(doctorKey, periodMonth);
        settlementService.calculateSettlement(doctorKey, periodMonth);
        return ApiResponse.ok(Map.of(
                "doctorKey", doctorKey,
                "period", periodMonth,
                "totalScore", score.getTotalScore(),
                "activeWeight", score.getActiveWeight(),
                "tier", score.getScoreTier(),
                "mode", score.getSettlementMode()
        ));
    }

    @PostMapping("/calculate-all")
    public ApiResponse<Map<String, Object>> calculateAll(
            @RequestParam(defaultValue = "") String period) {
        String periodMonth = period.isBlank() ? YearMonth.now().toString() : period;
        int calculated = 0;
        List<DoctorProfile> doctors = doctorRepo.findAll();

        for (DoctorProfile doctor : doctors) {
            try {
                kpiService.calculate(doctor.getDoctorKey(), periodMonth);
                calculated++;
            } catch (Exception e) {
                log.warn("KPI calc failed for {}: {}", doctor.getDoctorKey(), e.getMessage());
            }
        }

        for (DoctorProfile doctor : doctors) {
            try {
                settlementService.calculateSettlement(doctor.getDoctorKey(), periodMonth);
            } catch (Exception e) {
                log.warn("Settlement calc failed for {}: {}", doctor.getDoctorKey(), e.getMessage());
            }
        }
        return ApiResponse.ok(Map.of("calculated", calculated, "period", periodMonth));
    }

    @GetMapping("/{doctorKey}/scores")
    public ApiResponse<List<KpiScore>> getScores(@PathVariable String doctorKey) {
        return ApiResponse.ok(scoreRepo.findByDoctorKeyOrderByPeriodMonthDesc(doctorKey));
    }

    /**
     * 手动触发家医 KPI 批量计算（Round 2 测试用 / 首次写数据用）。
     * 正式运行由 {@link com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiScheduler} 每月 1 号 02:00 自动跑。
     */
    @PostMapping("/doctor/run")
    public ApiResponse<Map<String, Object>> runDoctorKpi(
            @RequestParam(defaultValue = "") String period) {
        String periodMonth = period.isBlank()
                ? YearMonth.now().minusMonths(1).toString()
                : period;
        int calculated = doctorKpiScheduler.runForPeriod(periodMonth);
        return ApiResponse.ok(Map.of(
                "calculated", calculated,
                "period", periodMonth,
                "engine", "doctor-kpi-round2"
        ));
    }

    @GetMapping("/{doctorKey}/scores/{period}/items")
    public ApiResponse<Map<String, Object>> getScoreItems(
            @PathVariable String doctorKey,
            @PathVariable String period) {
        KpiScore score = scoreRepo.findByDoctorKeyAndPeriodMonth(doctorKey, period)
                .orElseThrow(() -> new RuntimeException("Score not found"));
        List<KpiScoreItem> items = scoreItemRepo.findByKpiScoreIdOrderByIdAsc(score.getId());
        SettlementCalculation settlement = settlementRepo.findByDoctorKeyAndPeriodMonth(doctorKey, period).orElse(null);
        Map<String, KpiMetric> metricMap = metricRepo.findByEnabledTrueOrderByIdAsc().stream()
                .collect(Collectors.toMap(KpiMetric::getMetricCode, metric -> metric));
        List<Map<String, Object>> itemDetails = items.stream().map(item -> {
            KpiMetric metric = metricMap.get(item.getMetricCode());
            Map<String, Object> detail = new LinkedHashMap<>();
            detail.put("metricCode", item.getMetricCode());
            detail.put("metricName", metric != null ? metric.getMetricName() : item.getMetricCode());
            detail.put("weight", metric != null ? metric.getWeight() : 0);
            detail.put("rawRate", item.getRawRate());
            detail.put("weightedScore", item.getWeightedScore());
            detail.put("numerator", item.getNumerator());
            detail.put("denominator", item.getDenominator());
            detail.put("detail", item.getDetailJson());
            return detail;
        }).toList();
        int activeWeight = score.getActiveWeight() != null ? score.getActiveWeight() : 100;
        BigDecimal rawScore = score.getRawScore() != null
                ? score.getRawScore()
                : score.getTotalScore().multiply(BigDecimal.valueOf(activeWeight))
                .divide(BigDecimal.valueOf(100), 1, RoundingMode.HALF_UP);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("doctorKey", doctorKey);
        result.put("period", period);
        result.put("totalScore", score.getTotalScore());
        result.put("rawScore", rawScore);
        result.put("activeWeight", activeWeight);
        result.put("tier", score.getScoreTier() != null ? score.getScoreTier() : "");
        result.put("mode", score.getSettlementMode());
        result.put("items", itemDetails);
        result.put("rank", settlement != null ? settlement.getRankInPeriod() : null);
        result.put("totalDoctors", settlement != null ? settlement.getTotalDoctors() : null);
        result.put("maturity", settlement != null ? settlement.getMaturityLabel() : null);
        return ApiResponse.ok(result);
    }

    @GetMapping("/{doctorKey}/settlements")
    public ApiResponse<List<SettlementCalculation>> getSettlements(@PathVariable String doctorKey) {
        return ApiResponse.ok(settlementRepo.findByDoctorKeyOrderByPeriodMonthDesc(doctorKey));
    }

    @GetMapping("/rankings/{period}")
    public ApiResponse<List<Map<String, Object>>> getRankings(@PathVariable String period) {
        Map<String, DoctorProfile> doctorMap = doctorRepo.findAll().stream()
                .collect(Collectors.toMap(DoctorProfile::getDoctorKey, doctor -> doctor));
        List<Map<String, Object>> rankings = settlementRepo.findByPeriodMonthOrderByKpiTotalScoreDesc(period).stream()
                .map(calc -> {
                    KpiScore score = scoreRepo.findByDoctorKeyAndPeriodMonth(calc.getDoctorKey(), period).orElse(null);
                    DoctorProfile doctor = doctorMap.get(calc.getDoctorKey());
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("rank", calc.getRankInPeriod());
                    row.put("doctorKey", calc.getDoctorKey());
                    row.put("doctorName", doctor != null ? doctor.getName() : calc.getDoctorKey());
                    row.put("totalScore", calc.getKpiTotalScore());
                    row.put("activeWeight", score != null && score.getActiveWeight() != null ? score.getActiveWeight() : 100);
                    row.put("tier", calc.getScoreTier() != null ? calc.getScoreTier() : "");
                    row.put("maturity", calc.getMaturityLabel() != null ? calc.getMaturityLabel() : "LOW");
                    return row;
                })
                .toList();
        return ApiResponse.ok(rankings);
    }

    @GetMapping("/team-overview")
    public ApiResponse<List<Map<String, Object>>> getTeamOverview(
            @RequestParam(defaultValue = "current") String period) {
        String periodMonth = "current".equalsIgnoreCase(period) ? YearMonth.now().toString() : period;
        Map<String, DoctorProfile> doctorMap = doctorRepo.findAll().stream()
                .collect(Collectors.toMap(DoctorProfile::getDoctorKey, doctor -> doctor));

        Map<String, List<KpiScore>> grouped = scoreRepo.findAll().stream()
                .filter(score -> periodMonth.equals(score.getPeriodMonth()))
                .collect(Collectors.groupingBy(score -> {
                    DoctorProfile doctor = doctorMap.get(score.getDoctorKey());
                    if (doctor == null || doctor.getInstitution() == null || doctor.getInstitution().isBlank()) {
                        return "未分组团队";
                    }
                    return doctor.getInstitution();
                }));

        List<Map<String, Object>> result = grouped.entrySet().stream()
                .map(entry -> {
                    String teamName = entry.getKey();
                    List<KpiScore> scores = entry.getValue();
                    List<String> doctorKeys = scores.stream().map(KpiScore::getDoctorKey).distinct().toList();
                    BigDecimal avgTotal = average(scores.stream().map(KpiScore::getTotalScore).toList());
                    List<KpiScoreItem> scoreItems = scores.stream()
                            .flatMap(score -> scoreItemRepo.findByKpiScoreIdOrderByIdAsc(score.getId()).stream())
                            .toList();
                    // 按家医 18 文档五维聚合（sum of sub-metrics per dimension，再按团队求均）
                    BigDecimal avgAOutcome      = averageDimension(scoreItems, com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric.Dimension.A_OUTCOME, scores.size());
                    BigDecimal avgBCareGap      = averageDimension(scoreItems, com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric.Dimension.B_CARE_GAP, scores.size());
                    BigDecimal avgCTimeliness   = averageDimension(scoreItems, com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric.Dimension.C_TIMELINESS, scores.size());
                    BigDecimal avgDFollowup     = averageDimension(scoreItems, com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric.Dimension.D_FOLLOWUP, scores.size());
                    BigDecimal avgESatisfaction = averageDimension(scoreItems, com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric.Dimension.E_SATISFACTION, scores.size());
                    BigDecimal avgClosureRate = averageRawRate(scoreItems, "b1_gapClosure");
                    BigDecimal avgOnTimeRate  = averageRawRate(scoreItems, "c2_onTimeCompletion");

                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("teamId", teamName);
                    row.put("teamName", teamName);
                    row.put("memberCount", doctorKeys.size());
                    row.put("avgTotalScore", avgTotal);
                    row.put("avgAOutcome", avgAOutcome);
                    row.put("avgBCareGap", avgBCareGap);
                    row.put("avgCTimeliness", avgCTimeliness);
                    row.put("avgDFollowup", avgDFollowup);
                    row.put("avgESatisfaction", avgESatisfaction);
                    row.put("avgClosureRate", avgClosureRate);
                    row.put("avgOnTimeRate", avgOnTimeRate);
                    row.put("weakestDimension", weakestDimension(avgAOutcome, avgBCareGap, avgCTimeliness, avgDFollowup, avgESatisfaction));
                    return row;
                })
                .sorted(Comparator.comparing(
                        row -> (BigDecimal) row.get("avgTotalScore"),
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        return ApiResponse.ok(result);
    }

    @GetMapping("/{doctorKey}/{metricCode}/residents")
    public ApiResponse<Map<String, Object>> getMetricResidents(
            @PathVariable String doctorKey,
            @PathVariable String metricCode,
            @RequestParam(defaultValue = "") String period) {
        String periodMonth = period.isBlank() ? YearMonth.now().toString() : period;
        return ApiResponse.ok(kpiDrillService.drillResidents(doctorKey, metricCode, periodMonth));
    }

    private BigDecimal average(List<BigDecimal> values) {
        List<BigDecimal> filtered = values.stream().filter(java.util.Objects::nonNull).toList();
        if (filtered.isEmpty()) return BigDecimal.ZERO;
        return filtered.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(filtered.size()), 1, RoundingMode.HALF_UP);
    }

    private BigDecimal averageMetric(List<KpiScoreItem> items, String metricCode) {
        return average(items.stream()
                .filter(item -> metricCode.equals(item.getMetricCode()))
                .map(KpiScoreItem::getWeightedScore)
                .toList());
    }

    private BigDecimal averageRawRate(List<KpiScoreItem> items, String metricCode) {
        List<BigDecimal> rates = items.stream()
                .filter(item -> metricCode.equals(item.getMetricCode()))
                .map(KpiScoreItem::getRawRate)
                .filter(java.util.Objects::nonNull)
                .toList();
        return average(rates);
    }

    /**
     * 家医 KPI 团队最弱维度 — Round 2 返新五维 key（Q-final 芹芹约束 2）。
     * 旧值 b1SopCompletion/b2TaskResponse/b3CareGapClosure 已停用（防止新五维分数 + 旧 weakest key 的丑混搭）。
     */
    private String weakestDimension(BigDecimal avgAOutcome, BigDecimal avgBCareGap,
                                    BigDecimal avgCTimeliness, BigDecimal avgDFollowup,
                                    BigDecimal avgESatisfaction) {
        Map<String, BigDecimal> dims = new LinkedHashMap<>();
        dims.put("aOutcome",      avgAOutcome);
        dims.put("bCareGap",      avgBCareGap);
        dims.put("cTimeliness",   avgCTimeliness);
        dims.put("dFollowup",     avgDFollowup);
        // Round 2 E 维占位，不参与"最弱"比较（否则永远是它）
        if (avgESatisfaction != null && avgESatisfaction.compareTo(BigDecimal.ZERO) > 0) {
            dims.put("eSatisfaction", avgESatisfaction);
        }
        return dims.entrySet().stream()
                .filter(e -> e.getValue() != null)
                .min(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(null);
    }

    /**
     * 按家医五维大项聚合 — 对给定 Dimension 下的所有子项 weightedScore 求和，再按团队成员数均摊。
     * Round 2 无数据时返 0.0；保证即使 Calculator 全返 0 也不出 NPE。
     */
    private BigDecimal averageDimension(List<KpiScoreItem> items,
                                        com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric.Dimension dim,
                                        int teamSize) {
        if (teamSize <= 0) return BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        BigDecimal sum = items.stream()
                .filter(it -> {
                    com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric m =
                            com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric.fromSubCode(it.getMetricCode());
                    return m != null && m.dimension() == dim;
                })
                .map(KpiScoreItem::getWeightedScore)
                .filter(java.util.Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(teamSize), 1, RoundingMode.HALF_UP);
    }
}
