package com.hgi.healtharchive.domain.admin;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "city_configs")
@Data
public class AdminCityConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 50)
    private String province;

    @Column(nullable = false)
    private boolean enabled;

    @Column(name = "chronic_diseases_json", columnDefinition = "TEXT")
    private String chronicDiseasesJson;

    @Column(name = "product_catalog_json", columnDefinition = "TEXT")
    private String productCatalogJson;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
