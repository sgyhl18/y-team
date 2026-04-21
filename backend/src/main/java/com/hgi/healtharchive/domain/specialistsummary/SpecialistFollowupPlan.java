package com.hgi.healtharchive.domain.specialistsummary;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

/**
 * V2.2.1-rev S53: 基层接续要点 JSON 对象 DTO。
 *
 * 白名单 enum（后端 Validator 强校验）：
 *   - cycle: 复诊周期枚举
 *   - metrics[].type: 监测指标类型枚举
 *   - medAdjust[].action: 用药调整动作枚举
 *   - responsibility: 接续责任归属枚举
 *
 * 序列化到 referrals.specialist_summary_followup_plan (TEXT)，
 * Java 端用 Jackson ObjectMapper.writeValueAsString / readValue。
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record SpecialistFollowupPlan(
    String cycle,
    List<MonitorMetric> metrics,
    List<MedicationAdjust> medAdjust,
    String responsibility,
    String note
) {
    public record MonitorMetric(String type, String target) {}
    public record MedicationAdjust(String action, String drug, String note) {}

    // ── 枚举白名单（Validator 使用） ──────────────────────
    public static final java.util.Set<String> ALLOWED_CYCLES = java.util.Set.of(
        "1W", "2W", "1M", "3M", "6M", "NONE"
    );

    public static final java.util.Set<String> ALLOWED_METRIC_TYPES = java.util.Set.of(
        "HBA1C", "BP", "LDL", "RENAL", "LIVER", "FASTING_GLUCOSE", "BODY_WEIGHT", "OTHER"
    );

    public static final java.util.Set<String> ALLOWED_MED_ACTIONS = java.util.Set.of(
        "NEW", "STOP", "ADJUST"
    );

    public static final java.util.Set<String> ALLOWED_RESPONSIBILITIES = java.util.Set.of(
        "GP",               // 家医基层接续
        "SPECIALIST",       // 专科继续管理
        "OTHER_SPECIALTY",  // 转其他专科
        "PIFU"              // 患者发起型随访（一期不做，预留）
    );
}
