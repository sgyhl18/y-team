package com.hgi.healtharchive.domain.bundle;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "action_bundle_step_instance")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ActionBundleStepInstance {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "step_instance_id")
    private Long stepInstanceId;

    @Column(name = "bundle_instance_id", nullable = false)
    private Long bundleInstanceId;

    @Column(name = "plan_id")
    private Long planId;

    @Column(name = "step_code", nullable = false, length = 60)
    private String stepCode;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "due_at")
    private LocalDateTime dueAt;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "finished_at")
    private LocalDateTime finishedAt;

    @Column(name = "skipped_at")
    private LocalDateTime skippedAt;

    @Column(name = "skipped_reason", length = 255)
    private String skippedReason;

    @Column(name = "escalated_at")
    private LocalDateTime escalatedAt;

    @Column(name = "escalated_to_role", length = 30)
    private String escalatedToRole;

    @Column(name = "evidence_refs_json", columnDefinition = "TEXT")
    private String evidenceRefsJson;

    @Column(name = "owner_assignment_json", columnDefinition = "TEXT")
    private String ownerAssignmentJson;

    @Column(name = "channel_suggestions_json", columnDefinition = "TEXT")
    private String channelSuggestionsJson;
}
