package com.hgi.healtharchive.domain.specialistsummary;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * V2.2.1-rev S53: 专家摘要填写一次性 token 实体。
 *
 * 设计要点（对应 s53 规划高风险 2 修复）：
 *   - Token 必须有服务端状态，不能靠 HMAC 自包含
 *   - 原子 consume：UPDATE ... WHERE consumed_at IS NULL AND expires_at > NOW()
 *   - 审计字段：consumed_by_ip / consumed_by_ua 留痕（不参与决策）
 */
@Data
@Entity
@Table(name = "specialist_summary_token")
public class SpecialistSummaryToken {

    @Id
    @Column(name = "token", nullable = false, length = 64)
    private String token;

    @Column(name = "referral_id", nullable = false)
    private Long referralId;

    @Column(name = "specialist_id", nullable = false, length = 100)
    private String specialistId;

    @Column(name = "issued_at", nullable = false)
    private LocalDateTime issuedAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "consumed_at")
    private LocalDateTime consumedAt;

    @Column(name = "consumed_by_ip", length = 45)
    private String consumedByIp;

    @Column(name = "consumed_by_ua", length = 500)
    private String consumedByUa;

    @Column(name = "issued_by_user", length = 100)
    private String issuedByUser;
}
