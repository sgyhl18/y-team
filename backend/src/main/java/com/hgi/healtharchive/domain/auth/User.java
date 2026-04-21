package com.hgi.healtharchive.domain.auth;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Data
public class User {

    /** 主键 ID。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 登录手机号。 */
    @Column(nullable = false, unique = true, length = 20)
    private String phone;

    /** BCrypt 密码哈希。 */
    @Column(name = "password_hash", nullable = false, length = 200)
    private String passwordHash;

    /** Spring Security 角色值。 */
    @Column(nullable = false, length = 30)
    private String role;

    /** 用户业务标识。 */
    @Column(name = "user_key", length = 100)
    private String userKey;

    /** 用户类型。 */
    @Column(name = "user_type", length = 20)
    private String userType;

    /** 机构类型：ASSESS_ORG / CARE_ORG / null（非机构角色）。 */
    @Column(name = "org_type", length = 20)
    private String orgType;

    /** 机构标识（如 ASSESS-120-001）/ null（非机构角色）。 */
    @Column(name = "org_key", length = 64)
    private String orgKey;

    /** 标签 JSON。 */
    @Column(name = "tags_json", columnDefinition = "TEXT")
    private String tagsJson;

    /** 用户姓名。 */
    @Column(length = 100)
    private String name;

    /** 是否启用。 */
    @Column(nullable = false)
    private Boolean active = true;

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    /** 更新时间。 */
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    /** 激活完成时间。 */
    @Column(name = "activation_completed_at")
    private LocalDateTime activationCompletedAt;

    /** 人群分层编码。 */
    @Column(name = "population_layer", length = 16)
    private String populationLayer;

    /** 可用性状态。 */
    @Column(name = "availability_status", length = 20, nullable = false)
    private String availabilityStatus = "AVAILABLE";

    /** 暂停到何时。 */
    @Column(name = "paused_until")
    private LocalDateTime pausedUntil;

    @PrePersist
    void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
