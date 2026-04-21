package com.hgi.healtharchive.domain.orchestration.pathway;

import java.util.Map;
import java.util.Set;

/**
 * 首批三高试点标签字典 v1.0（芹芹 2026-04-19 拍板定稿）
 *
 * 权威文档：frontend/rules/19-tag-dictionary-3h-v1.md
 *
 * 本类仅作为启动时 pathway_def 校验用（未识别 tag/schema → WARN）。
 * 运行时规则求值在 JAR 侧 PathwayEligibilityEngine，同源独立维护 alias map。
 *
 * 随 Phase 3 (新 CFE features) / Phase 4 (新 pathway seeds) 落地时，
 * 本字典会扩充；当前只覆盖 v1.0 §2-§3 定义范围。
 */
public final class TagDictionary {

    private TagDictionary() {}

    /** 字典版本号，启动日志 + warn 消息里引用 */
    public static final String VERSION = "3h-v1.0";

    /** 所有合法的 CFE feature codes（v1.0 §2 全集） */
    public static final Set<String> KNOWN_CFE_FEATURES = Set.of(
            // §2.1 三高身份
            "HTN_PRESENT", "DM_PRESENT", "LIPID_PRESENT",
            // §2.2 三高组合
            "H2_3H_PRESENT", "H3_PRESENT", "MULTI_CHRONIC_PRESENT",
            // §2.3 心脑血管并发症
            "CHD_PRESENT", "MI_HISTORY", "PCI_CABG_HISTORY",
            "CBVD_PRESENT", "STROKE_HISTORY", "ASCVD_CONFIRMED",
            "PAD_PRESENT",
            // §2.4 肾脏并发症
            "CKD_PRESENT", "DKD_PRESENT", "ALBUMINURIA_PRESENT", "EGFR_LOW",
            // §2.5 糖尿病足与高风险
            "DIABETIC_FOOT_PRESENT", "INSULIN_STARTED_90D",
            "HYPOGLYCEMIA_EVENT_180D", "ACUTE_CV_EVENT_180D",
            // §2.6 指标与依从性
            "HBA1C_RECENT_90D", "LDL_RECENT_180D", "BP_RECENT_30D",
            "MED_ADHERENCE_GOOD_HTN", "MED_ADHERENCE_GOOD_DM",
            "MED_ADHERENCE_GOOD_LIPID", "MED_ADHERENCE_GOOD_CHD",
            "MED_ADHERENCE_LOW_HTN", "MED_ADHERENCE_LOW_DM",
            "MED_ADHERENCE_LOW_LIPID", "MED_ADHERENCE_LOW_CHD",
            // §6.2/6.3 退组断言（反向确认类）
            "HTN_PRESENT_FALSE_CONFIRMED", "DM_PRESENT_FALSE_CONFIRMED",
            "LIPID_PRESENT_FALSE_CONFIRMED", "H2_3H_PRESENT_FALSE_CONFIRMED",
            // Phase 1 兼容 — 旧 seed 里仍有引用
            "BASIC_MEDICAL_INSURED", "POST_DISCHARGE_WINDOW_30D",
            "MED_ADHERENCE_GOOD", "DYSLIPIDEMIA_CONFIRMED",
            "ASTHMA_PRESENT", "COPD_PRESENT", "HF_PRESENT",
            "REPEATED_HOSPITALIZATION_180D", "LTC_CERTIFIED"
    );

    /** 所有合法的 stratification canonical tags（v1.0 §3） */
    public static final Set<String> KNOWN_STRAT_TAGS = Set.of(
            // §3.1 疾病身份
            "DX_HTN", "DX_DM", "DX_LIPID", "DX_CHD", "DX_CBVD",
            "DX_STROKE", "DX_ASCVD",
            // §3.2 组合风险
            "RISK_H2_3H", "RISK_H3", "RISK_MULTI_CHRONIC", "RISK_COMPLEX_3H",
            // §3.3 并发症与二级预防
            "ELIG_ASCVD_SECONDARY", "ELIG_CHD_SECONDARY", "ELIG_STROKE_SECONDARY",
            "ELIG_RENAL_PROTECTION", "ELIG_DIABETIC_FOOT",
            // §3.4 Episode / 阶段
            "EP_STROKE_REHAB", "EP_POST_MI_180D", "EP_POST_PCI_CABG_365D",
            "EP_INSULIN_START_90D", "EP_POST_ACUTE_CV_180D",
            // §7 退组断言
            "DATA_CORRECTION_NO_HTN", "DATA_CORRECTION_NO_DM",
            "DATA_CORRECTION_NO_LIPID", "DATA_CORRECTION_NO_H2_3H",
            "DATA_CORRECTION_NO_ASCVD", "DATA_CORRECTION_NO_STROKE",
            "DATA_CORRECTION_NO_CKD", "DATA_CORRECTION_NO_DIABETIC_FOOT"
    );

    /** 合法层级（v1.0 §4） */
    public static final Set<String> KNOWN_LAYERS = Set.of("L0", "L1", "L2", "L3", "L4", "L5");

    /** Legacy alias → canonical（v1.0 §9.2）。引用这里的 tag 启动时会 WARN 提示迁移 */
    public static final Map<String, String> LEGACY_ALIAS = Map.ofEntries(
            Map.entry("HTN", "DX_HTN"),
            Map.entry("DM", "DX_DM"),
            Map.entry("LIPID", "DX_LIPID"),
            Map.entry("CHD", "DX_CHD"),
            Map.entry("CBVD", "DX_CBVD"),
            Map.entry("STROKE", "DX_STROKE"),
            Map.entry("ASCVD", "DX_ASCVD"),
            Map.entry("V05_stroke_rehab", "EP_STROKE_REHAB")
    );

    /** 合法的 schema 顶层 / 子层 key（v1.0 §6.1 + 历史兼容） */
    public static final Set<String> KNOWN_SCHEMA_KEYS = Set.of(
            // v1.0 组合节点
            "any_of", "all_of", "not",
            // v1.0 条件 leaf
            "requires_cfe", "requires_any_cfe", "requires_all_cfe",
            "requires_strat_tag", "requires_any_strat_tag", "requires_all_strat_tag",
            "requires_layer",
            // legacy（JAR 仍兼容）
            "requires", "entryLayers"
    );
}
