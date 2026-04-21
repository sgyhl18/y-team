package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_plan_addon_rules")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcPlanAddonRule {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "code", nullable = false, unique = true, length = 30)
    private String code;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "trigger_expr", nullable = false, length = 100)
    private String triggerExpr;
    @Column(name = "evidence", length = 200)
    private String evidence;
    @Column(name = "adds_json", columnDefinition = "TEXT")
    private String addsJson;
    @Column(name = "configs_json", columnDefinition = "TEXT")
    private String configsJson;
    @Column(name = "active", nullable = false)
    private Boolean active;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
