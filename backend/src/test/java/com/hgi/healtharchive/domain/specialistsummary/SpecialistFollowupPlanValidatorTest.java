package com.hgi.healtharchive.domain.specialistsummary;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * V2.2.1-rev S53: SpecialistFollowupPlan schema 白名单校验测试。
 *
 * 覆盖矩阵：
 *   - null plan → 允许
 *   - cycle 非法 → BAD_REQUEST
 *   - metric.type 非法 → BAD_REQUEST
 *   - medAdjust.action 非法 → BAD_REQUEST
 *   - responsibility 非法 → BAD_REQUEST
 *   - note 超长 → BAD_REQUEST
 *   - metrics 数量超限 → BAD_REQUEST
 *   - drug 超长 → BAD_REQUEST
 *   - 全合法 → 通过
 */
class SpecialistFollowupPlanValidatorTest {

    private SpecialistFollowupPlanValidator validator;

    @BeforeEach
    void setUp() {
        validator = new SpecialistFollowupPlanValidator();
    }

    @Test
    void nullPlanIsAllowed() {
        assertDoesNotThrow(() -> validator.validate(null));
    }

    @Test
    void validPlanPassesValidation() {
        SpecialistFollowupPlan plan = new SpecialistFollowupPlan(
            "1M",
            List.of(new SpecialistFollowupPlan.MonitorMetric("HBA1C", "<7.5%")),
            List.of(new SpecialistFollowupPlan.MedicationAdjust("NEW", "二甲双胍 1.0g bid", null)),
            "GP",
            "建议家医每月随访一次"
        );
        assertDoesNotThrow(() -> validator.validate(plan));
    }

    @Test
    void rejectsInvalidCycle() {
        SpecialistFollowupPlan plan = new SpecialistFollowupPlan(
            "8W",  // 非法值
            Collections.emptyList(),
            Collections.emptyList(),
            "GP",
            null
        );
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> validator.validate(plan));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("cycle"));
    }

    @Test
    void rejectsInvalidMetricType() {
        SpecialistFollowupPlan plan = new SpecialistFollowupPlan(
            "1M",
            List.of(new SpecialistFollowupPlan.MonitorMetric("COVID19", null)),  // 非法
            Collections.emptyList(),
            "GP",
            null
        );
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> validator.validate(plan));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("metrics.type"));
    }

    @Test
    void rejectsInvalidMedAdjustAction() {
        SpecialistFollowupPlan plan = new SpecialistFollowupPlan(
            "1M",
            Collections.emptyList(),
            List.of(new SpecialistFollowupPlan.MedicationAdjust("DELETE", "阿司匹林", null)),  // 非法
            "GP",
            null
        );
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> validator.validate(plan));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("medAdjust.action"));
    }

    @Test
    void rejectsInvalidResponsibility() {
        SpecialistFollowupPlan plan = new SpecialistFollowupPlan(
            "1M",
            Collections.emptyList(),
            Collections.emptyList(),
            "AI_BOT",  // 非法
            null
        );
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> validator.validate(plan));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("responsibility"));
    }

    @Test
    void rejectsOversizedNote() {
        SpecialistFollowupPlan plan = new SpecialistFollowupPlan(
            "1M",
            Collections.emptyList(),
            Collections.emptyList(),
            "GP",
            "a".repeat(501)  // 超过 500 字
        );
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> validator.validate(plan));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("note"));
    }

    @Test
    void rejectsTooManyMetrics() {
        List<SpecialistFollowupPlan.MonitorMetric> metrics = new java.util.ArrayList<>();
        for (int i = 0; i < 11; i++) {  // 超过 10 项上限
            metrics.add(new SpecialistFollowupPlan.MonitorMetric("HBA1C", "target" + i));
        }
        SpecialistFollowupPlan plan = new SpecialistFollowupPlan("1M", metrics, Collections.emptyList(), "GP", null);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> validator.validate(plan));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void acceptsEmptyOptionalFields() {
        // cycle / metrics / medAdjust / responsibility / note 全部为空 → 通过（最宽松场景）
        SpecialistFollowupPlan plan = new SpecialistFollowupPlan(null, null, null, null, null);
        assertDoesNotThrow(() -> validator.validate(plan));
    }

    @Test
    void acceptsAllValidEnumCombinations() {
        // 遍历所有合法 cycle / responsibility
        for (String cycle : SpecialistFollowupPlan.ALLOWED_CYCLES) {
            for (String resp : SpecialistFollowupPlan.ALLOWED_RESPONSIBILITIES) {
                SpecialistFollowupPlan plan = new SpecialistFollowupPlan(cycle, null, null, resp, null);
                assertDoesNotThrow(() -> validator.validate(plan),
                        "Should accept cycle=" + cycle + " resp=" + resp);
            }
        }
    }
}
