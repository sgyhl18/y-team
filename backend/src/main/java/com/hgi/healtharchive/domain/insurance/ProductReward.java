package com.hgi.healtharchive.domain.insurance;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "product_rewards")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductReward {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "reward_name", nullable = false, length = 200)
    private String rewardName;

    @Column(length = 500)
    private String description;

    @Column(name = "sort_order")
    private Integer sortOrder;
}
