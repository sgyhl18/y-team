package com.hgi.healtharchive.domain.insurance;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "product_health_tasks")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductHealthTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "task_name", nullable = false, length = 300)
    private String taskName;

    @Column(length = 100)
    private String frequency;

    @Column(name = "unlocks_benefit", length = 300)
    private String unlocksBenefit;

    @Column(name = "sort_order")
    private Integer sortOrder;
}
