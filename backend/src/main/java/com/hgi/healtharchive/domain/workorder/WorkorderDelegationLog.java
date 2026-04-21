package com.hgi.healtharchive.domain.workorder;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "workorder_delegation_log")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkorderDelegationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "workorder_id", nullable = false)
    private Long workorderId;

    @Column(name = "from_assignee", length = 64)
    private String fromAssignee;

    @Column(name = "to_assignee", nullable = false, length = 64)
    private String toAssignee;

    @Column(nullable = false, length = 32)
    private String mode;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(name = "operator_id", nullable = false, length = 64)
    private String operatorId;

    @Column(name = "hop_number", nullable = false)
    private Integer hopNumber;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}

