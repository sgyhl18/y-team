package com.hgi.healtharchive.domain.bundle;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "action_bundle_trigger_map")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ActionBundleTriggerMap {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "trigger_map_id")
    private Long triggerMapId;

    @Column(name = "trigger_expr", nullable = false, columnDefinition = "TEXT")
    private String triggerExpr;

    @Column(name = "bundle_code", nullable = false, length = 60)
    private String bundleCode;

    @Column(name = "priority", nullable = false)
    private Integer priority;

    @Column(name = "domain", nullable = false, length = 20)
    private String domain;

    @Column(name = "coexist_policy", nullable = false, length = 30)
    private String coexistPolicy;

    @Column(name = "auto_create_flag", nullable = false)
    private Boolean autoCreateFlag;

    @Column(name = "source_ref", length = 60)
    private String sourceRef;

    @Column(name = "enabled", nullable = false)
    private Boolean enabled;
}
