package com.hgi.healtharchive.domain.bundle;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "override_log")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class OverrideLog {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "override_id")
    private Long overrideId;

    @Column(name = "bundle_instance_id")
    private Long bundleInstanceId;

    @Column(name = "step_instance_id")
    private Long stepInstanceId;

    @Column(name = "override_type", nullable = false, length = 30)
    private String overrideType;

    @Column(name = "target_status_after", nullable = false, length = 20)
    private String targetStatusAfter;

    @Column(name = "rule_version", length = 20)
    private String ruleVersion;

    @Column(name = "before_state_json", columnDefinition = "TEXT")
    private String beforeStateJson;

    @Column(name = "after_state_json", columnDefinition = "TEXT")
    private String afterStateJson;

    @Column(name = "operator_id", length = 50)
    private String operatorId;

    @Column(name = "operator_role", length = 30)
    private String operatorRole;

    @Column(name = "reason_code", length = 30)
    private String reasonCode;

    @Column(name = "reason_text", length = 500)
    private String reasonText;

    @Column(name = "trace_id", length = 50)
    private String traceId;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
