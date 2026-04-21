package com.hgi.healtharchive.domain.kpi.doctor;

import com.hgi.healtharchive.domain.kpi.KpiScore;
import com.hgi.healtharchive.domain.kpi.KpiScoreItem;
import com.hgi.healtharchive.domain.kpi.KpiScoreItemRepository;
import com.hgi.healtharchive.domain.kpi.KpiScoreRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * 家医 KPI 主算 Service 聚合逻辑测试。
 * 核心验证（芹芹 Q-final 三约束）：
 *  1. totalScore = normalizedScore
 *  2. E 维不进 activeWeight（Round 2 E 占位不拉低分数）
 *  3. normalizedScore = rawTotal × 100 / 90 当 E 未启用
 */
@ExtendWith(MockitoExtension.class)
class DoctorKpiCalculationServiceTest {

    @Mock private KpiScoreRepository scoreRepo;
    @Mock private KpiScoreItemRepository scoreItemRepo;
    @Mock private DoctorKpiCalculators calculators;

    private DoctorKpiCalculationService service;

    @BeforeEach
    void setUp() {
        service = new DoctorKpiCalculationService(scoreRepo, scoreItemRepo, calculators);
    }

    @Test
    void normalizedScoreEquals100PercentWhenAllNonESubMetricsFull() {
        // 给每个子项返满分（= subMetric.weight），E 返 0
        stubCalculatorsFullExceptE();
        stubSaveReturningSelf();

        KpiScore saved = service.calculate("doc_main", "2026-04");

        // rawTotal = 20+5+5+20+5+10+10+10+5+0 = 90
        // activeWeight = 90（E 不进）
        // normalized = 90 × 100 / 90 = 100
        assertEquals(new BigDecimal("90.0"), saved.getRawScore(),         "rawScore 应为 90");
        assertEquals(Integer.valueOf(90),    saved.getActiveWeight(),     "activeWeight 应为 90（E 未启用）");
        assertEquals(new BigDecimal("100.0"), saved.getNormalizedScore(), "normalized = 90×100/90 = 100");
        assertEquals(saved.getNormalizedScore(), saved.getTotalScore(),   "芹芹约束 1: totalScore = normalizedScore");
        assertEquals("A", saved.getScoreTier(), "normalized=100 应为 A 等");
    }

    @Test
    void normalizedScoreNotPulledDownByEPlaceholder() {
        // 所有非 E 子项 rawRate=0.5 → 各返 weight × 0.5
        // rawTotal = (20+5+5+20+5+10+10+10+5)×0.5 = 90×0.5 = 45
        // activeWeight = 90（E 不进）
        // normalized = 45 × 100 / 90 = 50.0
        // 如果 E 进分母就是 45 × 100 / 100 = 45.0（被拉低 5 分）
        stubCalculatorsHalfExceptE();
        stubSaveReturningSelf();

        KpiScore saved = service.calculate("doc_main", "2026-04");

        assertEquals(new BigDecimal("45.0"),  saved.getRawScore());
        assertEquals(Integer.valueOf(90),     saved.getActiveWeight(), "E 不进分母 → activeWeight=90");
        assertEquals(new BigDecimal("50.0"),  saved.getNormalizedScore(),
                "E 占位不拉低：normalized = 50（方案 X 会是 45 被拉低）");
        assertEquals(saved.getNormalizedScore(), saved.getTotalScore());
    }

    @Test
    void emptyDataReturnsZeroNotError() {
        // 每个子项都返 placeholder（weightedScore = 0）
        when(calculators.calculate(any(), any(), any()))
                .thenAnswer(inv -> CalculationResult.placeholder(inv.getArgument(0), "test-empty"));
        stubSaveReturningSelf();

        KpiScore saved = service.calculate("doc_empty", "2026-04");

        assertEquals(0, saved.getRawScore().compareTo(BigDecimal.ZERO),         "空数据 rawScore=0");
        assertEquals(0, saved.getNormalizedScore().compareTo(BigDecimal.ZERO),  "空数据 normalized=0");
        assertEquals(0, saved.getTotalScore().compareTo(BigDecimal.ZERO));
        assertEquals("D", saved.getScoreTier(), "normalized=0 落 D 等");
    }

    @Test
    void tenItemsPersistedPerCalculation() {
        when(calculators.calculate(any(), any(), any()))
                .thenAnswer(inv -> CalculationResult.placeholder(inv.getArgument(0), "any"));
        stubSaveReturningSelf();

        service.calculate("doc_count", "2026-04");

        // 验证恰好 10 个 KpiScoreItem 被 save（对应 10 子项）
        ArgumentCaptor<KpiScoreItem> captor = ArgumentCaptor.forClass(KpiScoreItem.class);
        org.mockito.Mockito.verify(scoreItemRepo, org.mockito.Mockito.times(10)).save(captor.capture());
        assertEquals(10, captor.getAllValues().size(), "10 子项都应落库");

        // 验证 metricCode 覆盖全部 10 枚举
        java.util.Set<String> codes = captor.getAllValues().stream()
                .map(KpiScoreItem::getMetricCode)
                .collect(java.util.stream.Collectors.toSet());
        for (DoctorKpiMetric m : DoctorKpiMetric.values()) {
            assertTrue(codes.contains(m.subCode()), "应包含 " + m.subCode());
        }
    }

    @Test
    void priorScoreOverwrittenOnRecalculate() {
        KpiScore prior = new KpiScore();
        prior.setId(999L);
        when(scoreRepo.findByDoctorKeyAndPeriodMonth("doc_redo", "2026-04"))
                .thenReturn(Optional.of(prior));
        when(calculators.calculate(any(), any(), any()))
                .thenAnswer(inv -> CalculationResult.placeholder(inv.getArgument(0), "redo"));
        stubSaveReturningSelf();

        service.calculate("doc_redo", "2026-04");

        org.mockito.Mockito.verify(scoreItemRepo).deleteByKpiScoreId(999L);
        org.mockito.Mockito.verify(scoreRepo).delete(prior);
    }

    // ═══════════════════════════════════════════════════════════════════
    // Helpers
    // ═══════════════════════════════════════════════════════════════════

    private void stubCalculatorsFullExceptE() {
        when(calculators.calculate(any(), any(), any())).thenAnswer(inv -> {
            DoctorKpiMetric m = inv.getArgument(0);
            if (m == DoctorKpiMetric.E_SATISFACTION) {
                return CalculationResult.placeholder(m, "Round 2 placeholder");
            }
            return fullScore(m);
        });
    }

    private void stubCalculatorsHalfExceptE() {
        when(calculators.calculate(any(), any(), any())).thenAnswer(inv -> {
            DoctorKpiMetric m = inv.getArgument(0);
            if (m == DoctorKpiMetric.E_SATISFACTION) {
                return CalculationResult.placeholder(m, "Round 2 placeholder");
            }
            return halfScore(m);
        });
    }

    private CalculationResult fullScore(DoctorKpiMetric m) {
        return new CalculationResult(
                new BigDecimal("1.00"),
                BigDecimal.valueOf(m.weight()).setScale(1, RoundingMode.HALF_UP),
                10, 10,
                "{\"test\":\"full\"}");
    }

    private CalculationResult halfScore(DoctorKpiMetric m) {
        return new CalculationResult(
                new BigDecimal("0.50"),
                BigDecimal.valueOf(m.weight() * 0.5).setScale(1, RoundingMode.HALF_UP),
                5, 10,
                "{\"test\":\"half\"}");
    }

    private void stubSaveReturningSelf() {
        when(scoreRepo.save(any(KpiScore.class))).thenAnswer(inv -> {
            KpiScore s = inv.getArgument(0);
            if (s.getId() == null) s.setId(1L);
            return s;
        });
    }
}
