package com.hgi.healtharchive.domain.bundle;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "action_bundle_instance")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ActionBundleInstance {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "bundle_instance_id")
    private Long bundleInstanceId;

    @Column(name = "bundle_code", nullable = false, length = 60)
    private String bundleCode;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "parent_plan_id")
    private Long parentPlanId;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "priority_score")
    private Integer priorityScore;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "complete_due_at")
    private LocalDateTime completeDueAt;

    @Column(name = "completion_progress_pct")
    private Integer completionProgressPct;

    @Column(name = "suppressed_by_bundle_id")
    private Long suppressedByBundleId;

    @Column(name = "suppressed_reason", length = 100)
    private String suppressedReason;

    @Column(name = "suppressed_at")
    private LocalDateTime suppressedAt;

    @Column(name = "source_workflow_proposal_id", length = 60)
    private String sourceWorkflowProposalId;

    @Column(name = "source_object_refs_json", columnDefinition = "TEXT")
    private String sourceObjectRefsJson;

    @Column(name = "evidence_refs_json", columnDefinition = "TEXT")
    private String evidenceRefsJson;

    @Column(name = "rule_version", length = 20)
    private String ruleVersion;

    @Column(name = "owner_assignment_json", columnDefinition = "TEXT")
    private String ownerAssignmentJson;
}
