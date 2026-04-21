package com.hgi.healtharchive.domain.workorder;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "work_orders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_no", nullable = false, unique = true, length = 30)
    private String orderNo;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "varchar(20)")
    private WorkOrderType type;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "assignee_id", length = 64)
    private String assigneeId;

    @Column(name = "current_hop_count", nullable = false)
    @Builder.Default
    private Integer currentHopCount = 0;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "varchar(20)")
    @Builder.Default
    private WorkOrderStatus status = WorkOrderStatus.pending;

    @Column(name = "materials_json", columnDefinition = "TEXT")
    private String materialsJson;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        submittedAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
