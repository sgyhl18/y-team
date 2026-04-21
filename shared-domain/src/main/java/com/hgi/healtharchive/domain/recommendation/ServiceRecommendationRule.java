package com.hgi.healtharchive.domain.recommendation;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "service_recommendation_rules")
public class ServiceRecommendationRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "trigger_scenario", nullable = false, length = 100)
    private String triggerScenario;

    @Column(name = "trigger_condition", length = 200)
    private String triggerCondition;

    @Column(name = "service_name", nullable = false, length = 100)
    private String serviceName;

    /** paid_link | internal_page | inquiry | free */
    @Column(name = "service_type", nullable = false, length = 50)
    private String serviceType;

    @Column(name = "short_desc", length = 300)
    private String shortDesc;

    @Column(name = "detail_desc", columnDefinition = "TEXT")
    private String detailDesc;

    @Column(name = "price_hint", length = 80)
    private String priceHint;

    @Column(name = "link_url", length = 500)
    private String linkUrl;

    @Column(name = "internal_page", length = 80)
    private String internalPage;

    /** 本月使用/购买人数，用于社会证明展示 */
    @Column(name = "social_proof_count", nullable = false)
    private Integer socialProofCount = 0;

    /** 平均评分 0.0–5.0 */
    @Column(name = "avg_rating", nullable = false, precision = 3, scale = 1)
    private BigDecimal avgRating = new BigDecimal("5.0");

    @Column(nullable = false)
    private Integer priority = 0;

    @Column(nullable = false)
    private Boolean active = true;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "condition_json", columnDefinition = "TEXT")
    private String conditionJson;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
