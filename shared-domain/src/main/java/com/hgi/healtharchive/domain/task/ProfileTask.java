package com.hgi.healtharchive.domain.task;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "profile_tasks")
@Data
public class ProfileTask {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(length = 300)
    private String description;

    @Column(name = "hgi_boost")
    private Integer hgiBoost;

    // V31 fields — 对齐 frontend/rules/07-pathway-tasks.md
    @Column(name = "task_type", length = 20)
    private String taskType; // MONITORING/ASSESSMENT/SCREENING/LAB/FOLLOWUP/EDUCATION/EXERCISE

    @Column(length = 20)
    private String frequency; // 每天/每季度/每半年/每年

    @Column(name = "unlock_points")
    private Integer unlockPoints = 0; // 完成得健康积分

    @Column(name = "unlock_benefit", length = 50)
    private String unlockBenefit = ""; // 完成解锁健康权益描述

    @Column(length = 20)
    private String priority; // high, normal

    @Column(name = "action_type", length = 30)
    private String actionType;

    @Column(name = "action_label", length = 30)
    private String actionLabel;

    private Boolean completed = false;

    // V13 cross-end fields
    @Column(name = "source_type", length = 30)
    private String sourceType = "system";

    @Column(name = "source_id")
    private Long sourceId;

    @Column(name = "deadline_time")
    private LocalDateTime deadlineTime;

    @Column(name = "doctor_key", length = 50)
    private String doctorKey;

    // V51 — dynamic task generation fields
    @Column(name = "pathway_enrollment_id")
    private Long pathwayEnrollmentId;

    @Column(name = "task_template_id")
    private Long taskTemplateId;

    @Column(name = "care_gap_instance_id")
    private Long careGapInstanceId;

    @Column(name = "stage_code", length = 50)
    private String stageCode;

    @Column(name = "generation_source", length = 30)
    private String generationSource;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "source_rule_code", length = 64)
    private String sourceRuleCode;

    @Column(name = "pathway_code", length = 64)
    private String pathwayCode;

    @Column(name = "clinical_context_key", length = 64)
    private String clinicalContextKey;

    @Column(name = "source_trace_id")
    private Long sourceTraceId;

    @Column(name = "task_semantic_type", length = 30)
    private String taskSemanticType;

    @Column(name = "triggers_recalc", length = 20)
    private String triggersRecalc = "NONE";

    // V54 — display curation fields (展示裁剪层，不影响临床逻辑)
    @Column(name = "display_status", length = 20)
    private String displayStatus = "VISIBLE"; // VISIBLE / MERGED_CHILD / SUPPRESSED

    @Column(name = "parent_task_id")
    private Long parentTaskId; // 被合并时指向父卡片任务ID

    @Column(name = "display_bundle_code", length = 50)
    private String displayBundleCode; // e.g. CARDIOMETABOLIC_COMBO

    @Column(name = "display_priority")
    private Integer displayPriority = 50; // 0=最高, 100=最低, 默认50

    @Column(name = "display_fields_json", columnDefinition = "TEXT")
    private String displayFieldsJson;
}
