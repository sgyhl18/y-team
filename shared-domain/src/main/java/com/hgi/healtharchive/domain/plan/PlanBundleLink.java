package com.hgi.healtharchive.domain.plan;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "plan_bundle_link")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class PlanBundleLink {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "plan_bundle_link_id")
    private Long planBundleLinkId;

    @Column(name = "plan_id", nullable = false)
    private Long planId;

    @Column(name = "bundle_instance_id", nullable = false)
    private Long bundleInstanceId;

    @Column(name = "relation_role", nullable = false, length = 20)
    private String relationRole;

    @Column(name = "link_status", nullable = false, length = 20)
    private String linkStatus;

    @Column(name = "join_reason_code", length = 30)
    private String joinReasonCode;

    @Column(name = "join_reason_text", length = 500)
    private String joinReasonText;

    @Column(name = "joined_at", insertable = false, updatable = false)
    private LocalDateTime joinedAt;

    @Column(name = "left_at")
    private LocalDateTime leftAt;

    @Column(name = "created_by", length = 50)
    private String createdBy;
}
