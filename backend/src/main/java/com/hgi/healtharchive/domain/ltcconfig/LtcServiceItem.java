package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_service_items")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcServiceItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "code", nullable = false, unique = true, length = 20)
    private String code;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "category", nullable = false, length = 20)
    private String category;
    @Column(name = "roles_json", columnDefinition = "TEXT")
    private String rolesJson;
    @Column(name = "min_duration", nullable = false)
    private Integer minDuration;
    @Column(name = "payer", nullable = false, length = 20)
    private String payer;
    @Column(name = "need_order", nullable = false)
    private Boolean needOrder;
    @Column(name = "need_consent", nullable = false)
    private Boolean needConsent;
    @Column(name = "version", nullable = false, length = 10)
    private String version;
    @Column(name = "status", nullable = false, length = 10)
    private String status;
    @Column(name = "default_sop_code", length = 20)
    private String defaultSopCode;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
