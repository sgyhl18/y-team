package com.hgi.healtharchive.domain.ltcshared;

/**
 * 天津 LTC 档案文档类型。
 * 对应架构设计 Section 4.1。
 */
public enum LtcDocType {
    /** 参保人员基本信息。 */
    BASIC_INFO,
    /** 失能评估申请材料。 */
    APPLY_MATERIAL,
    /** 基本情况表。 */
    BASIC_FORM,
    /** 现场监督表。 */
    SUPERVISION_FORM,
    /** 失能评估结论。 */
    ASSESSMENT_RESULT,
    /** 护理服务建议书。 */
    SUGGESTION_LETTER,
    /** 护理服务计划（含调整记录）。 */
    CARE_PLAN,
    /** 服务执行记录。 */
    SERVICE_RECORD,
    /** 监督抽查结果。 */
    INSPECTION_RESULT
}
