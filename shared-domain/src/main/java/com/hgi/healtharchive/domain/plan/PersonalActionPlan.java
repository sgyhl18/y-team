package com.hgi.healtharchive.domain.plan;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "personal_action_plan")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class PersonalActionPlan {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "plan_id")
    private Long planId;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "plan_code", nullable = false, length = 60)
    private String planCode;

    @Column(name = "plan_name", length = 100)
    private String planName;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "current_phase", length = 30)
    private String currentPhase;

    @Column(name = "goal_summary", columnDefinition = "TEXT")
    private String goalSummary;

    @Column(name = "owner_role", length = 30)
    private String ownerRole;

    @Column(name = "owner_assignment_json", columnDefinition = "TEXT")
    private String ownerAssignmentJson;

    @Column(name = "priority_score")
    private Integer priorityScore;

    @Column(name = "start_at")
    private LocalDateTime startAt;

    @Column(name = "effective_at")
    private LocalDateTime effectiveAt;

    @Column(name = "review_due_at")
    private LocalDateTime reviewDueAt;

    @Column(name = "next_recalc_at")
    private LocalDateTime nextRecalcAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "closed_at")
    private LocalDateTime closedAt;

    @Column(name = "close_reason_code", length = 30)
    private String closeReasonCode;

    @Column(name = "close_reason_text", length = 500)
    private String closeReasonText;

    @Column(name = "approval_status", length = 20)
    private String approvalStatus;

    @Column(name = "approved_by", length = 50)
    private String approvedBy;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "source_object_refs_json", columnDefinition = "TEXT")
    private String sourceObjectRefsJson;

    @Column(name = "evidence_refs_json", columnDefinition = "TEXT")
    private String evidenceRefsJson;

    @Column(name = "rule_version", length = 20)
    private String ruleVersion;

    @Column(name = "created_by", length = 50)
    private String createdBy;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;
}
