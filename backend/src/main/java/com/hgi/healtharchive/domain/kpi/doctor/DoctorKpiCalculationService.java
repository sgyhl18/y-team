package com.hgi.healtharchive.domain.kpi.doctor;

import com.hgi.healtharchive.domain.kpi.KpiScore;
import com.hgi.healtharchive.domain.kpi.KpiScoreItem;
import com.hgi.healtharchive.domain.kpi.KpiScoreItemRepository;
import com.hgi.healtharchive.domain.kpi.KpiScoreRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;

/**
 * 家医 KPI 主算服务（区别于长护 {@link com.hgi.healtharchive.domain.kpi.KpiCalculationService}）。
 *
 * 规则源：frontend/rules/18-doctor-kpi-rules.md（2026-04-18 芹芹拍板）。
 * Round 2 核心约束：
 *   1. 五维权重 A:30 / B:25 / C:20 / D:15 / E:10（硬禁区，禁改）
 *   2. totalScore 字段对外返回 normalizedScore（芹芹 Q-final 约束 1）
 *   3. E 维 Round 2 占位，不计入 activeWeight，不拉低分数
 *   4. A/B/C 真算；D1 按 followup_tasks.status='completed' 过渡；D2/E 占位 0
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DoctorKpiCalculationService {

    private final KpiScoreRepository scoreRepo;
    private final KpiScoreItemRepository scoreItemRepo;
    private final DoctorKpiCalculators calculators;

    @Transactional
    public KpiScore calculate(String doctorKey, String periodMonth) {
        YearMonth period = YearMonth.parse(periodMonth);

        scoreRepo.findByDoctorKeyAndPeriodMonth(doctorKey, periodMonth).ifPresent(existing -> {
            scoreItemRepo.deleteByKpiScoreId(existing.getId());
            scoreItemRepo.flush();
            scoreRepo.delete(existing);
            scoreRepo.flush();
        });

        KpiScore score = new KpiScore();
        score.setDoctorKey(doctorKey);
        score.setPeriodMonth(periodMonth);
        score.setSettlementMode("SHADOW");
        score.setCalculatedAt(LocalDateTime.now());
        score.setCalculatedBy("doctor-kpi-scheduler");
        score = scoreRepo.save(score);

        BigDecimal rawTotal = BigDecimal.ZERO;
        int activeWeight = 0;

        for (DoctorKpiMetric metric : DoctorKpiMetric.values()) {
            CalculationResult result = calculators.calculate(metric, doctorKey, period);

            KpiScoreItem item = new KpiScoreItem();
            item.setKpiScoreId(score.getId());
            item.setMetricCode(metric.subCode());
            item.setRawRate(result.rawRate());
            item.setWeightedScore(result.weightedScore());
            item.setNumerator(result.numerator());
            item.setDenominator(result.denominator());
            item.setDetailJson(result.detailJson());
            scoreItemRepo.save(item);

            rawTotal = rawTotal.add(nonNull(result.weightedScore()));

            // Round 2：E 维占位不参与归一化分母，避免拉低分数（Q-final-1 方案 Y）
            if (metric != DoctorKpiMetric.E_SATISFACTION) {
                activeWeight += metric.weight();
            }
        }

        BigDecimal normalized = activeWeight > 0
                ? rawTotal.multiply(BigDecimal.valueOf(100))
                         .divide(BigDecimal.valueOf(activeWeight), 1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);

        score.setRawScore(rawTotal.setScale(1, RoundingMode.HALF_UP));
        score.setActiveWeight(activeWeight);
        score.setNormalizedScore(normalized);
        // 芹芹 Q-final 约束 1：API totalScore 对外统一返 normalizedScore
        score.setTotalScore(normalized);
        score.setScoreTier(determineTier(normalized.doubleValue()));
        score = scoreRepo.save(score);

        log.info("Doctor KPI calculated: doctor={} period={} raw={} activeWeight={} normalized={} tier={}",
                doctorKey, periodMonth, rawTotal, activeWeight, normalized, score.getScoreTier());
        return score;
    }

    private String determineTier(double normalized) {
        if (normalized >= 85) return "A";
        if (normalized >= 70) return "B";
        if (normalized >= 55) return "C";
        return "D";
    }

    private BigDecimal nonNull(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
