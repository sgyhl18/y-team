package com.hgi.healtharchive.domain.kpi.doctor;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 单个 KPI 子项计算产出 — 对应 kpi_score_items 一行。
 *
 * rawRate       原始比率（numerator / denominator），0.00 ~ 1.00，展示用
 * weightedScore 权重后得分（= rawRate × subWeight）
 * numerator/denominator  分子分母（可为 null 表不参与评估 N/A）
 * detailJson    审计/追溯 JSON 快照
 */
public record CalculationResult(
        BigDecimal rawRate,
        BigDecimal weightedScore,
        Integer numerator,
        Integer denominator,
        String detailJson
) {
    /** Round 2 占位/过渡/N/A 统一兜底 — 全 0 + detailJson 注明 */
    public static CalculationResult placeholder(DoctorKpiMetric metric, String note) {
        return new CalculationResult(
                BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP),
                0,
                0,
                "{\"metric\":\"" + metric.subCode() + "\",\"status\":\"PLACEHOLDER\",\"note\":\"" + note + "\"}"
        );
    }
}
