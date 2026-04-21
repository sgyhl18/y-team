package com.hgi.healtharchive.domain.kpi.doctor;

import java.util.Arrays;
import java.util.List;

/**
 * 家医 KPI 10 子项 + 5 维大项权威口径。
 *
 * 规则源：frontend/rules/18-doctor-kpi-rules.md（2026-04-18 芹芹拍板）。
 * 权重硬禁区（feedback #36 第 2 类）：A:30 / B:25 / C:20 / D:15 / E:10，禁止修改。
 * 子项权重拆分（Q-final 拍板）：
 *   A = 20 + 5 + 5（关键检查完成 / 可评估率 / PDC）
 *   B = 20 + 5（Gap 关闭率 / 逾期 Gap 关闭）
 *   C = 10 + 10（首响 / 按时完成）
 *   D = 10 + 5（随访完整率 / 异常处理闭环率）
 *   E = 10（满意度，Round 2 占位 0）
 */
public enum DoctorKpiMetric {

    A1_CHECK_COMPLETION     ("a1_checkCompletion",     Dimension.A_OUTCOME,     20, false),
    A2_EVALUABLE_RATE       ("a2_evaluableRate",       Dimension.A_OUTCOME,      5, false),
    A3_PDC                  ("a3_pdc",                 Dimension.A_OUTCOME,      5, false),

    B1_GAP_CLOSURE          ("b1_gapClosure",          Dimension.B_CARE_GAP,    20, false),
    B2_GAP_OVERDUE_CLOSURE  ("b2_gapOverdueClosure",   Dimension.B_CARE_GAP,     5, false),

    C1_FIRST_RESPONSE       ("c1_firstResponse",       Dimension.C_TIMELINESS,  10, false),
    C2_ON_TIME_COMPLETION   ("c2_onTimeCompletion",    Dimension.C_TIMELINESS,  10, false),

    D1_FOLLOWUP_COMPLETION  ("d1_followupCompletion",  Dimension.D_FOLLOWUP,    10, true),   // Round 2 transitional: uses followup_tasks.status='completed'
    D2_FOLLOWUP_QUALITY     ("d2_followupQuality",     Dimension.D_FOLLOWUP,     5, true),   // Round 2 placeholder: returns 0 until structured fields populated

    E_SATISFACTION          ("e_satisfaction",         Dimension.E_SATISFACTION,10, true);   // Round 2 placeholder: returns 0 until SMS feedback enabled

    private final String subCode;
    private final Dimension dimension;
    private final int weight;
    private final boolean transitional;

    DoctorKpiMetric(String subCode, Dimension dimension, int weight, boolean transitional) {
        this.subCode = subCode;
        this.dimension = dimension;
        this.weight = weight;
        this.transitional = transitional;
    }

    public String subCode()         { return subCode; }
    public Dimension dimension()    { return dimension; }
    public int weight()             { return weight; }
    public boolean isTransitional() { return transitional; }

    public static DoctorKpiMetric fromSubCode(String code) {
        for (DoctorKpiMetric m : values()) {
            if (m.subCode.equals(code)) return m;
        }
        return null;
    }

    /** 五维大项 — 权威 key 用于 weakestDimension / 前端聚合 */
    public enum Dimension {
        A_OUTCOME       ("aOutcome",       30, "关键检查与结果"),
        B_CARE_GAP      ("bCareGap",       25, "CARE GAP 闭环"),
        C_TIMELINESS    ("cTimeliness",    20, "任务时效"),
        D_FOLLOWUP      ("dFollowup",      15, "随访质量"),
        E_SATISFACTION  ("eSatisfaction",  10, "居民满意度");

        private final String code;
        private final int weight;
        private final String label;

        Dimension(String code, int weight, String label) {
            this.code = code;
            this.weight = weight;
            this.label = label;
        }

        public String code()  { return code; }
        public int weight()   { return weight; }
        public String label() { return label; }

        public List<DoctorKpiMetric> subMetrics() {
            return Arrays.stream(DoctorKpiMetric.values())
                    .filter(m -> m.dimension == this)
                    .toList();
        }
    }
}
