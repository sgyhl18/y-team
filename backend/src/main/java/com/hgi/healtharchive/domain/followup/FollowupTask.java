package com.hgi.healtharchive.domain.followup;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "followup_tasks")
public class FollowupTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_key", nullable = false)
    private String patientKey;

    @Column(name = "doctor_key", nullable = false)
    private String doctorKey;

    @Column(name = "disease_name")
    private String diseaseName;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "status", nullable = false)
    private String status = "pending";

    @Column(name = "call_note")
    private String callNote;

    @Column(name = "last_visit_date")
    private LocalDate lastVisitDate;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    // V13 cross-end fields
    @Column(name = "task_no", length = 30)
    private String taskNo;

    @Column(name = "task_type", length = 5)
    private String taskType = "黄";

    @Column(name = "reason", columnDefinition = "TEXT")
    private String reason;

    @Column(name = "trigger_source", length = 50)
    private String triggerSource = "系统规则";

    @Column(name = "visit_type", length = 20)
    private String visitType;

    @Column(name = "template_name", length = 100)
    private String templateName;

    @Column(name = "push_to_patient")
    private Boolean pushToPatient = false;

    @Column(name = "patient_task_id")
    private Long patientTaskId;

    @Column(name = "care_gap_instance_id")
    private Long careGapInstanceId;

    @Column(name = "answer_json", columnDefinition = "TEXT")
    private String answerJson;

    @Column(name = "source_trace_id")
    private Long sourceTraceId;

    // V155 家医 KPI D 维（随访质量）结构化字段 — Round 2 默认 false，待填充
    @Column(name = "followup_completed", nullable = false)
    private Boolean followupCompleted = false;

    @Column(name = "followup_complete_fields", nullable = false)
    private Boolean followupCompleteFields = false;

    @Column(name = "has_abnormal", nullable = false)
    private Boolean hasAbnormal = false;

    @Column(name = "abnormal_handled", nullable = false)
    private Boolean abnormalHandled = false;
}
