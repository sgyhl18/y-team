package com.hgi.healtharchive.domain.kpi.doctor;

import org.junit.jupiter.api.Test;

import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 家医 KPI enum 权重守护测试 — feedback #36 硬禁区第 2 类。
 * 任何未来对 DoctorKpiMetric 权重的修改（30/25/20/15/10 / 子项拆分）都会立刻被这些断言拦住。
 * 规则源：frontend/rules/18-doctor-kpi-rules.md（2026-04-18 芹芹拍板）。
 */
class DoctorKpiMetricTest {

    @Test
    void fiveDimensionsTotalTo100() {
        int sum = Arrays.stream(DoctorKpiMetric.Dimension.values())
                .mapToInt(DoctorKpiMetric.Dimension::weight)
                .sum();
        assertEquals(100, sum, "五维权重总和必须 = 100（A:30 + B:25 + C:20 + D:15 + E:10）");
    }

    @Test
    void dimensionWeightsMatchRulebook() {
        assertEquals(30, DoctorKpiMetric.Dimension.A_OUTCOME.weight(),      "A 维权重 = 30");
        assertEquals(25, DoctorKpiMetric.Dimension.B_CARE_GAP.weight(),     "B 维权重 = 25");
        assertEquals(20, DoctorKpiMetric.Dimension.C_TIMELINESS.weight(),   "C 维权重 = 20");
        assertEquals(15, DoctorKpiMetric.Dimension.D_FOLLOWUP.weight(),     "D 维权重 = 15");
        assertEquals(10, DoctorKpiMetric.Dimension.E_SATISFACTION.weight(), "E 维权重 = 10");
    }

    @Test
    void aSubMetricsSumTo30() {
        int sum = DoctorKpiMetric.Dimension.A_OUTCOME.subMetrics().stream()
                .mapToInt(DoctorKpiMetric::weight)
                .sum();
        assertEquals(30, sum, "A 子项 20+5+5 = 30（Q-final 芹芹拍板拆分）");
    }

    @Test
    void bSubMetricsSumTo25() {
        int sum = DoctorKpiMetric.Dimension.B_CARE_GAP.subMetrics().stream()
                .mapToInt(DoctorKpiMetric::weight)
                .sum();
        assertEquals(25, sum, "B 子项 20+5 = 25");
    }

    @Test
    void cSubMetricsSumTo20() {
        int sum = DoctorKpiMetric.Dimension.C_TIMELINESS.subMetrics().stream()
                .mapToInt(DoctorKpiMetric::weight)
                .sum();
        assertEquals(20, sum, "C 子项 10+10 = 20");
    }

    @Test
    void dSubMetricsSumTo15() {
        int sum = DoctorKpiMetric.Dimension.D_FOLLOWUP.subMetrics().stream()
                .mapToInt(DoctorKpiMetric::weight)
                .sum();
        assertEquals(15, sum, "D 子项 10+5 = 15");
    }

    @Test
    void eSubMetricsSumTo10() {
        int sum = DoctorKpiMetric.Dimension.E_SATISFACTION.subMetrics().stream()
                .mapToInt(DoctorKpiMetric::weight)
                .sum();
        assertEquals(10, sum, "E 子项聚合 = 10");
    }

    @Test
    void fromSubCodeRoundTrip() {
        for (DoctorKpiMetric m : DoctorKpiMetric.values()) {
            assertEquals(m, DoctorKpiMetric.fromSubCode(m.subCode()),
                    "fromSubCode 应正确反查 " + m.subCode());
        }
        assertNull(DoctorKpiMetric.fromSubCode("nonexistent"));
        assertNull(DoctorKpiMetric.fromSubCode(null));
    }

    @Test
    void transitionalFlagsMatchRound2Design() {
        // Round 2 过渡/占位的四个子项：D1 / D2 / E
        assertTrue(DoctorKpiMetric.D1_FOLLOWUP_COMPLETION.isTransitional(), "D1 Round 2 过渡");
        assertTrue(DoctorKpiMetric.D2_FOLLOWUP_QUALITY.isTransitional(),    "D2 Round 2 占位");
        assertTrue(DoctorKpiMetric.E_SATISFACTION.isTransitional(),          "E Round 2 占位");
        // A/B/C 子项不是过渡（A3 虽然实现占位但定义是正式指标）
        assertFalse(DoctorKpiMetric.A1_CHECK_COMPLETION.isTransitional());
        assertFalse(DoctorKpiMetric.B1_GAP_CLOSURE.isTransitional());
        assertFalse(DoctorKpiMetric.C1_FIRST_RESPONSE.isTransitional());
    }

    @Test
    void tenSubMetricsExist() {
        assertEquals(10, DoctorKpiMetric.values().length,
                "α 方案 10 子项（a1/a2/a3 + b1/b2 + c1/c2 + d1/d2 + e）");
    }

    @Test
    void dimensionCodesForApiAndWeakestDimension() {
        // 管理端 weakestDimension 返 key 必须是这 5 个（Q-final 芹芹约束 2）
        assertEquals("aOutcome",      DoctorKpiMetric.Dimension.A_OUTCOME.code());
        assertEquals("bCareGap",      DoctorKpiMetric.Dimension.B_CARE_GAP.code());
        assertEquals("cTimeliness",   DoctorKpiMetric.Dimension.C_TIMELINESS.code());
        assertEquals("dFollowup",     DoctorKpiMetric.Dimension.D_FOLLOWUP.code());
        assertEquals("eSatisfaction", DoctorKpiMetric.Dimension.E_SATISFACTION.code());
    }
}
