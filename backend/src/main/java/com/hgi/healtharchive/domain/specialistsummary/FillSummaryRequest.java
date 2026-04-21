package com.hgi.healtharchive.domain.specialistsummary;

import lombok.Data;

import java.util.List;

/**
 * V2.2.1-rev S53: 填写摘要请求 DTO。
 *
 * 直接来自 iframe 表单 POST。字段来源：
 *   - visit_type: 6 选 1 单选
 *   - key_findings: 5 选多的 checkbox
 *   - followup_plan: 结构化复合对象（由 SpecialistFollowupPlanValidator 校验）
 *   - note: 选填补充说明
 *   - source: 系统自动判定 HIS_IFRAME / GRYBY_WEB / PROXY_BY_COORDINATOR
 */
@Data
public class FillSummaryRequest {
    private String visitType;                      // OUTPATIENT_INITIAL/FOLLOWUP/EXAM/PROCEDURE/REMOTE/OTHER
    private List<String> keyFindings;              // [CONFIRMED, RED_FLAG_RULED_OUT, NEEDS_FURTHER_EXAM, NEEDS_MEDICATION_ADJUST, NO_FINDING]
    private SpecialistFollowupPlan followupPlan;   // 嵌套 DTO
    private String note;                           // ≤500 字
    private String source;                         // HIS_IFRAME / GRYBY_WEB / PROXY_BY_COORDINATOR
}
