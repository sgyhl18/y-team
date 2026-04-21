package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_sop_templates")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcSopTemplate {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "code", nullable = false, unique = true, length = 20)
    private String code;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "role", nullable = false, length = 20)
    private String role;
    @Column(name = "version", nullable = false, length = 10)
    private String version;
    @Column(name = "steps_json", columnDefinition = "TEXT")
    private String stepsJson;
    @Column(name = "updated_at")
    private LocalDate updatedAt;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
