package com.hgi.healtharchive.domain.insurance;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "product_upgrades")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductUpgrade {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "upgrade_label", nullable = false, length = 100)
    private String upgradeLabel;

    @Column(name = "from_desc", length = 300)
    private String fromDesc;

    @Column(name = "to_desc", length = 300)
    private String toDesc;

    @Column(name = "sort_order")
    private Integer sortOrder;
}
