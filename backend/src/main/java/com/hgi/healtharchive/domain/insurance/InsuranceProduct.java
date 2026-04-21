package com.hgi.healtharchive.domain.insurance;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "insurance_products")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InsuranceProduct {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_code", nullable = false, unique = true, length = 50)
    private String productCode;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(length = 50)
    private String badge;

    @Column(name = "theme_color", length = 20)
    private String themeColor;

    @Column(name = "price_label", length = 100)
    private String priceLabel;

    @Column(name = "price_min", precision = 10, scale = 2)
    private BigDecimal priceMin;

    @Column(length = 500)
    private String tagline;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column
    private Boolean enabled;

    @Column(name = "sort_order")
    private Integer sortOrder;

    @Column(name = "insurance_company", columnDefinition = "TEXT")
    private String insuranceCompany;

    @Column(name = "age_range", length = 50)
    private String ageRange;

    @Column(name = "coverage_period", length = 20)
    private String coveragePeriod;

    @Column(name = "health_mgmt_services", columnDefinition = "TEXT")
    private String healthMgmtServices;

    @Column(name = "rate_table_json", columnDefinition = "TEXT")
    private String rateTableJson;

    @Column(name = "drug_catalog_name", length = 100)
    private String drugCatalogName;

    @Column(name = "product_type", length = 30)
    private String productType;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
