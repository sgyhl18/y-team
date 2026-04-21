package com.hgi.healtharchive.domain.specialistsummary;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * V2.2.1-rev S53: SpecialistSummaryTokenService 测试。
 *
 * 覆盖矩阵（对应高风险 2 修复）：
 *   - generate(): 生成 token 有服务端状态（调 repository.save）
 *   - consumeAndGet() 成功: tryConsume 返回 1 → findById 返回 token 记录
 *   - consumeAndGet() 失败 - token 不存在: tryConsume=0 + findById empty → NOT_FOUND
 *   - consumeAndGet() 失败 - 已使用: tryConsume=0 + consumedAt 非 null → CONFLICT
 *   - consumeAndGet() 失败 - 已过期: tryConsume=0 + expiresAt 过去 → GONE
 *   - peek(): 不修改 consumed_at，允许后续 consume
 *   - Token 格式: 长度 64，含随机性（两次生成不相同）
 */
@ExtendWith(MockitoExtension.class)
class SpecialistSummaryTokenServiceTest {

    @Mock private SpecialistSummaryTokenRepository tokenRepository;

    private SpecialistSummaryTokenService tokenService;

    @BeforeEach
    void setUp() {
        tokenService = new SpecialistSummaryTokenService(tokenRepository);
        ReflectionTestUtils.setField(tokenService, "tokenSecret", "test-secret-for-unit-testing");
        ReflectionTestUtils.setField(tokenService, "tokenTtlHours", 4);
    }

    // ──────────────── generate ────────────────

    @Test
    void generateCreatesTokenWithServerState() {
        when(tokenRepository.save(any(SpecialistSummaryToken.class))).thenAnswer(inv -> inv.getArgument(0));

        SpecialistSummaryToken token = tokenService.generate(100L, "dr_zhang_001", "coordinator_42");

        assertNotNull(token.getToken());
        assertEquals(64, token.getToken().length());
        assertEquals(100L, token.getReferralId());
        assertEquals("dr_zhang_001", token.getSpecialistId());
        assertEquals("coordinator_42", token.getIssuedByUser());
        assertNotNull(token.getIssuedAt());
        assertNotNull(token.getExpiresAt());
        // 有效期应该是 4 小时后
        assertTrue(token.getExpiresAt().isAfter(LocalDateTime.now().plusHours(3).plusMinutes(55)));
        assertTrue(token.getExpiresAt().isBefore(LocalDateTime.now().plusHours(4).plusMinutes(5)));
        verify(tokenRepository).save(any(SpecialistSummaryToken.class));
    }

    @Test
    void generateRejectsNullReferralId() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.generate(null, "dr_zhang", "coord"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void generateRejectsBlankSpecialistId() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.generate(100L, "   ", "coord"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void twoGenerationsProduceDifferentTokens() {
        when(tokenRepository.save(any(SpecialistSummaryToken.class))).thenAnswer(inv -> inv.getArgument(0));

        SpecialistSummaryToken t1 = tokenService.generate(100L, "dr_zhang", "coord");
        SpecialistSummaryToken t2 = tokenService.generate(100L, "dr_zhang", "coord");

        assertTrue(!t1.getToken().equals(t2.getToken()),
                "相同输入两次生成应产生不同的 token（UUID 随机性）");
    }

    // ──────────────── consumeAndGet 成功路径 ────────────────

    @Test
    void consumeAndGetSucceedsWhenTokenValidAndUnused() {
        SpecialistSummaryToken stored = validStoredToken("TOK1", 100L, "dr_zhang");
        when(tokenRepository.tryConsume(anyString(), any(), anyString(), anyString())).thenReturn(1);
        when(tokenRepository.findById("TOK1")).thenReturn(Optional.of(stored));

        SpecialistSummaryToken result = tokenService.consumeAndGet("TOK1", "1.2.3.4", "test-ua");

        assertEquals("TOK1", result.getToken());
        assertEquals(100L, result.getReferralId());
    }

    // ──────────────── consumeAndGet 失败分类 ────────────────

    @Test
    void consumeAndGetReturnsNotFoundWhenTokenDoesNotExist() {
        when(tokenRepository.tryConsume(anyString(), any(), anyString(), anyString())).thenReturn(0);
        when(tokenRepository.findById(anyString())).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.consumeAndGet("UNKNOWN", "1.2.3.4", "ua"));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void consumeAndGetReturnsConflictWhenAlreadyConsumed() {
        SpecialistSummaryToken consumed = validStoredToken("TOK2", 100L, "dr_zhang");
        consumed.setConsumedAt(LocalDateTime.now().minusMinutes(5));  // 已使用

        when(tokenRepository.tryConsume(anyString(), any(), anyString(), anyString())).thenReturn(0);
        when(tokenRepository.findById("TOK2")).thenReturn(Optional.of(consumed));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.consumeAndGet("TOK2", "1.2.3.4", "ua"));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("已使用"));
    }

    @Test
    void consumeAndGetReturnsGoneWhenExpired() {
        SpecialistSummaryToken expired = validStoredToken("TOK3", 100L, "dr_zhang");
        expired.setExpiresAt(LocalDateTime.now().minusMinutes(1));  // 已过期

        when(tokenRepository.tryConsume(anyString(), any(), anyString(), anyString())).thenReturn(0);
        when(tokenRepository.findById("TOK3")).thenReturn(Optional.of(expired));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.consumeAndGet("TOK3", "1.2.3.4", "ua"));
        assertEquals(HttpStatus.GONE, ex.getStatusCode());
    }

    @Test
    void consumeAndGetRejectsBlankToken() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.consumeAndGet("   ", "1.2.3.4", "ua"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        // 不应该调 repository
        verify(tokenRepository, never()).tryConsume(anyString(), any(), anyString(), anyString());
    }

    @Test
    void consumeTruncatesOversizedUserAgent() {
        // UA 超过 500 字时应截断而不是抛异常
        SpecialistSummaryToken stored = validStoredToken("TOK4", 100L, "dr_zhang");
        when(tokenRepository.tryConsume(anyString(), any(), anyString(), anyString())).thenReturn(1);
        when(tokenRepository.findById("TOK4")).thenReturn(Optional.of(stored));

        String longUa = "a".repeat(600);
        assertDoesNotThrow(() -> tokenService.consumeAndGet("TOK4", "1.2.3.4", longUa));
    }

    // ──────────────── peek (不消费) ────────────────

    @Test
    void peekReturnsTokenWithoutConsumingIt() {
        SpecialistSummaryToken stored = validStoredToken("TOK5", 100L, "dr_zhang");
        when(tokenRepository.findById("TOK5")).thenReturn(Optional.of(stored));

        SpecialistSummaryToken result = tokenService.peek("TOK5");

        assertEquals("TOK5", result.getToken());
        // tryConsume 不应该被调（peek 只读）
        verify(tokenRepository, never()).tryConsume(anyString(), any(), anyString(), anyString());
    }

    @Test
    void peekRejectsAlreadyConsumed() {
        SpecialistSummaryToken stored = validStoredToken("TOK6", 100L, "dr_zhang");
        stored.setConsumedAt(LocalDateTime.now().minusMinutes(5));
        when(tokenRepository.findById("TOK6")).thenReturn(Optional.of(stored));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.peek("TOK6"));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void peekRejectsExpired() {
        SpecialistSummaryToken stored = validStoredToken("TOK7", 100L, "dr_zhang");
        stored.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        when(tokenRepository.findById("TOK7")).thenReturn(Optional.of(stored));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.peek("TOK7"));
        assertEquals(HttpStatus.GONE, ex.getStatusCode());
    }

    @Test
    void peekRejectsNotFound() {
        when(tokenRepository.findById(anyString())).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> tokenService.peek("UNKNOWN"));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    // ──────────────── helpers ────────────────

    private SpecialistSummaryToken validStoredToken(String token, Long referralId, String specialistId) {
        SpecialistSummaryToken t = new SpecialistSummaryToken();
        t.setToken(token);
        t.setReferralId(referralId);
        t.setSpecialistId(specialistId);
        t.setIssuedAt(LocalDateTime.now().minusMinutes(5));
        t.setExpiresAt(LocalDateTime.now().plusHours(3));
        return t;
    }
}
