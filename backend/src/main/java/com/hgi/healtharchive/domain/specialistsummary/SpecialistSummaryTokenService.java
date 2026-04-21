package com.hgi.healtharchive.domain.specialistsummary;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

/**
 * V2.2.1-rev S53: 专家摘要一次性 token 生成 + 原子 consume。
 *
 * 核心规则（对应 s53 规划高风险 2 修复）：
 *   - token 有服务端状态存在 specialist_summary_token 表
 *   - 有效期 4 小时（B1 决策）
 *   - 原子 consume：UPDATE WHERE consumed_at IS NULL AND expires_at > NOW()
 *     若 update 行数为 0，根据实际状态返回对应 4xx 错误
 *   - 错误分类：NOT_FOUND（token 不存在）/ CONFLICT（已使用）/ GONE（已过期）
 *   - Token 格式：UUID + SHA256(referral_id + specialist_id + UUID + secret) 前缀混合
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class SpecialistSummaryTokenService {

    private final SpecialistSummaryTokenRepository tokenRepository;

    @Value("${referral.embed.token-secret:gryby-default-dev-secret-DO-NOT-USE-IN-PROD}")
    private String tokenSecret;

    @Value("${referral.embed.token-ttl-hours:4}")
    private int tokenTtlHours;

    private static final SecureRandom RANDOM = new SecureRandom();

    /**
     * 为指定 referral + specialist 生成一次性 token。
     * 调用方：管理端生成填写入口 / HIS 对接回调 / 系统自动推送。
     */
    @Transactional
    public SpecialistSummaryToken generate(Long referralId, String specialistId, String issuedByUser) {
        if (referralId == null || specialistId == null || specialistId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "生成 token 需要 referralId + specialistId");
        }

        String tokenValue = buildSecureTokenValue(referralId, specialistId);

        SpecialistSummaryToken token = new SpecialistSummaryToken();
        token.setToken(tokenValue);
        token.setReferralId(referralId);
        token.setSpecialistId(specialistId);
        token.setIssuedAt(LocalDateTime.now());
        token.setExpiresAt(LocalDateTime.now().plusHours(tokenTtlHours));
        token.setIssuedByUser(issuedByUser);

        SpecialistSummaryToken saved = tokenRepository.save(token);
        log.info("SpecialistSummaryToken issued referralId={} specialistId={} expiresAt={}",
                referralId, specialistId, saved.getExpiresAt());
        return saved;
    }

    /**
     * 原子 consume：成功时返回 token 记录，失败时抛对应 4xx 异常。
     * 防止重放：update 操作带 consumed_at IS NULL 条件，只有首次调用能成功。
     */
    @Transactional
    public SpecialistSummaryToken consumeAndGet(String token, String clientIp, String userAgent) {
        if (token == null || token.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "token 不能为空");
        }

        LocalDateTime now = LocalDateTime.now();
        String safeUa = userAgent == null ? null : (userAgent.length() > 500 ? userAgent.substring(0, 500) : userAgent);

        int updated = tokenRepository.tryConsume(token, now, clientIp, safeUa);

        if (updated == 0) {
            // 区分失败原因并返回合适的 HTTP 状态码
            Optional<SpecialistSummaryToken> existing = tokenRepository.findById(token);
            if (existing.isEmpty()) {
                log.warn("Token consume failed: token not found (ip={})", clientIp);
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "token 不存在");
            }
            SpecialistSummaryToken t = existing.get();
            if (t.getConsumedAt() != null) {
                log.warn("Token consume failed: already consumed at {} (ip={})", t.getConsumedAt(), clientIp);
                throw new ResponseStatusException(HttpStatus.CONFLICT, "token 已使用，不能重复填写");
            }
            if (t.getExpiresAt().isBefore(now)) {
                log.warn("Token consume failed: expired at {} (ip={})", t.getExpiresAt(), clientIp);
                throw new ResponseStatusException(HttpStatus.GONE, "token 已过期，请重新生成");
            }
            // 兜底（并发理论上可能）
            log.error("Token consume failed: concurrent conflict (ip={})", clientIp);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "token 并发冲突，请重试");
        }

        SpecialistSummaryToken consumed = tokenRepository.findById(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                        "token consume 后找不到记录"));
        log.info("Token consumed referralId={} specialistId={} ip={}",
                consumed.getReferralId(), consumed.getSpecialistId(), clientIp);
        return consumed;
    }

    /**
     * 不消费 token，仅用于 iframe 初始化时获取 referralId（预览模式）。
     * 不修改 consumed_at 字段，允许后续 consume。
     */
    @Transactional(readOnly = true)
    public SpecialistSummaryToken peek(String token) {
        SpecialistSummaryToken record = tokenRepository.findById(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "token 不存在"));
        if (record.getConsumedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "token 已使用");
        }
        if (record.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.GONE, "token 已过期");
        }
        return record;
    }

    /**
     * 构造 token 字符串：UUID(32) + HMAC 简化摘要前 32 字符 = 64 字符。
     * 防暴力枚举：熵足够高 + 服务端状态校验双保险。
     */
    private String buildSecureTokenValue(Long referralId, String specialistId) {
        String uuid = UUID.randomUUID().toString().replace("-", "");  // 32 字符
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        String payload = referralId + "." + specialistId + "." + uuid + "."
                       + Base64.getEncoder().encodeToString(salt) + "." + tokenSecret;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(payload.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (int i = 0; i < 16; i++) {  // 只取前 16 字节 = 32 字符 hex
                hex.append(String.format("%02x", hash[i]));
            }
            return uuid + hex.toString();
        } catch (Exception e) {
            throw new IllegalStateException("token 生成失败：SHA-256 不可用", e);
        }
    }
}
