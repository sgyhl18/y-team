package com.hgi.healtharchive.domain.bundle;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "action_bundle_step_def")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ActionBundleStepDef {

    @Id
    @Column(name = "step_code", length = 60)
    private String stepCode;

    @Column(name = "bundle_code", nullable = false, length = 60)
    private String bundleCode;

    @Column(name = "sequence_no", nullable = false)
    private Integer sequenceNo;

    @Column(name = "step_name", nullable = false, length = 100)
    private String stepName;

    @Column(name = "step_class", nullable = false, length = 25)
    private String stepClass;

    @Column(name = "step_type", nullable = false, length = 20)
    private String stepType;

    @Column(name = "mandatory_flag", nullable = false)
    private Boolean mandatoryFlag;

    @Column(name = "skip_allowed_flag", nullable = false)
    private Boolean skipAllowedFlag;

    @Column(name = "due_offset_iso", length = 20)
    private String dueOffsetIso;

    @Column(name = "completion_rule", length = 100)
    private String completionRule;

    @Column(name = "completion_evidence_types_json", columnDefinition = "TEXT")
    private String completionEvidenceTypesJson;

    @Column(name = "owner_role", length = 30)
    private String ownerRole;

    @Column(name = "escalation_role", length = 30)
    private String escalationRole;

    @Column(name = "source_ref", length = 60)
    private String sourceRef;
}
