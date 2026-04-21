package com.hgi.healtharchive.domain.crossend;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "referrals")
public class Referral {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "referral_no", nullable = false, length = 30, unique = true)
    private String referralNo;

    @Column(name = "patient_key", nullable = false, length = 50)
    private String patientKey;

    @Column(name = "doctor_key", nullable = false, length = 50)
    private String doctorKey;

    @Column(name = "mode", nullable = false, length = 20)
    private String mode;

    @Column(name = "target_member_id", length = 50)
    private String targetMemberId;

    @Column(name = "target_name", length = 50)
    private String targetName;

    @Column(name = "target_role", length = 50)
    private String targetRole;

    @Column(name = "target_institution", length = 100)
    private String targetInstitution;

    @Column(name = "urgency", nullable = false, length = 20)
    private String urgency = "normal";

    // V2.2 规则9 + B2: 紧急度三档 + 红旗独立（CRITICAL 自动升级红通）
    @Column(name = "urgency_level", nullable = false, length = 20)
    private String urgencyLevel = "ROUTINE";

    @Column(name = "is_red_flag", nullable = false)
    private Boolean isRedFlag = false;

    // V2.2 B3: SLA 响应时长（SLA 起点仍为 created_at）
    @Column(name = "first_action_at")
    private LocalDateTime firstActionAt;

    @Column(name = "reason", columnDefinition = "TEXT")
    private String reason;

    @Column(name = "attach_json", columnDefinition = "TEXT")
    private String attachJson;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "pending";

    @Column(name = "response_note", columnDefinition = "TEXT")
    private String responseNote;

    @Column(name = "patient_task_id")
    private Long patientTaskId;

    @Column(name = "lane", length = 20)
    private String lane;

    @Column(name = "target_department", length = 100)
    private String targetDepartment;

    @Column(name = "target_service_id")
    private Long targetServiceId;

    @Column(name = "suggested_specialist_name", length = 100)
    private String suggestedSpecialistName;

    @Column(name = "assigned_specialist_name", length = 100)
    private String assignedSpecialistName;

    @Column(name = "coordinator_id")
    private Long coordinatorId;

    @Column(name = "coordinator_note", columnDefinition = "TEXT")
    private String coordinatorNote;

    @Column(name = "triage_result", length = 30)
    private String triageResult;

    // V2.2 规则5 + B4: consult_mode 三选一（禁 HYBRID，DTO+Service 双层守卫）
    @Column(name = "consult_mode", nullable = false, length = 20)
    private String consultMode = "OFFLINE";

    @Column(name = "consult_sla_hours")
    private Integer consultSlaHours;

    // V2.2 规则3 + B5: 改科室双轨留痕
    @Column(name = "department_modified", nullable = false)
    private Boolean departmentModified = false;

    @Column(name = "department_modified_reason_code", length = 30)
    private String departmentModifiedReasonCode;

    @Column(name = "department_modified_reason_text", columnDefinition = "TEXT")
    private String departmentModifiedReasonText;

    @Column(name = "department_modified_at")
    private LocalDateTime departmentModifiedAt;

    @Column(name = "department_modified_by")
    private Long departmentModifiedBy;

    // V2.2 规则11: 家医接续自动派单
    @Column(name = "followup_required", nullable = false)
    private Boolean followupRequired = false;

    @Column(name = "followup_task_id")
    private Long followupTaskId;

    // V2.2.1-rev S53: 专家摘要结构化字段（数据质量 KPI，不参与业务闭环）
    @Column(name = "specialist_summary_visit_type", length = 30)
    private String specialistSummaryVisitType;

    @Column(name = "specialist_summary_key_findings", columnDefinition = "TEXT")
    private String specialistSummaryKeyFindings;      // JSON 数组字符串

    @Column(name = "specialist_summary_followup_plan", columnDefinition = "TEXT")
    private String specialistSummaryFollowupPlan;     // JSON 对象字符串

    @Column(name = "specialist_summary_note", length = 500)
    private String specialistSummaryNote;

    @Column(name = "specialist_summary_filled_at")
    private LocalDateTime specialistSummaryFilledAt;

    @Column(name = "specialist_summary_filled_by", length = 100)
    private String specialistSummaryFilledBy;         // B2: HIS user id 字符串

    @Column(name = "specialist_summary_source", length = 20)
    private String specialistSummarySource;           // HIS_IFRAME / GRYBY_WEB / PROXY_BY_COORDINATOR

    @Column(name = "specialist_summary_complete", nullable = false)
    private Boolean specialistSummaryComplete = false;

    @Column(name = "specialist_summary_reminder_count", nullable = false)
    private Integer specialistSummaryReminderCount = 0;

    @Column(name = "appointment_time")
    private LocalDateTime appointmentTime;

    @Column(name = "appointment_location", length = 200)
    private String appointmentLocation;

    @Column(name = "advice_request_text", columnDefinition = "TEXT")
    private String adviceRequestText;

    @Column(name = "advice_response_text", columnDefinition = "TEXT")
    private String adviceResponseText;

    @Column(name = "advice_auto_converted")
    private Boolean adviceAutoConverted = false;

    @Column(name = "specialist_report_json", columnDefinition = "TEXT")
    private String specialistReportJson;

    @Column(name = "specialist_report_received_at")
    private LocalDateTime specialistReportReceivedAt;

    @Column(name = "gp_followup_scheduled")
    private Boolean gpFollowupScheduled = false;

    @Column(name = "referral_back_date")
    private LocalDate referralBackDate;

    @Column(name = "referral_back_note", columnDefinition = "TEXT")
    private String referralBackNote;

    @Column(name = "patient_notified")
    private Boolean patientNotified = false;

    @Column(name = "next_step_acknowledged")
    private Boolean nextStepAcknowledged = false;

    @Column(name = "next_step_acknowledged_at")
    private LocalDateTime nextStepAcknowledgedAt;

    @Column(name = "closed_at")
    private LocalDateTime closedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
