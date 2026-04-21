package com.hgi.healtharchive.domain.insurance;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "product_coverages")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductCoverage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(nullable = false, length = 300)
    private String name;

    @Column(length = 50)
    private String amount;

    @Column(length = 100)
    private String pct;

    @JsonProperty("isHighlight")
    @Column(name = "is_highlight")
    private Boolean isHighlight;

    @Column(name = "sort_order")
    private Integer sortOrder;

    @Column(name = "deductible", length = 300)
    private String deductible;

    @Column(name = "coverage_notes", columnDefinition = "TEXT")
    private String coverageNotes;
}
