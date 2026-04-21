package com.hgi.healtharchive.domain.plan;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "plan_change_log")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class PlanChangeLog {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "plan_change_id")
    private Long planChangeId;

    @Column(name = "plan_id", nullable = false)
    private Long planId;

    @Column(name = "change_type", nullable = false, length = 30)
    private String changeType;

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
