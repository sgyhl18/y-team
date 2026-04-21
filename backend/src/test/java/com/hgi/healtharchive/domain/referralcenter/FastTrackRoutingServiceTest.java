package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.domain.crossend.Referral;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

/**
 * V2.2 规则 10: 红通 fast-track 匹配算法测试。
 *
 * 覆盖矩阵：
 *   - 按 target_department 精确匹配（首选优先级最小者）
 *   - 目标科室无匹配 → 跨科全局兜底
 *   - 完全无 fast-track 配置 → empty（需人工兜底）
 *   - target_department 为 null / 空白 → 直接走全局兜底
 */
@ExtendWith(MockitoExtension.class)
class FastTrackRoutingServiceTest {

    @Mock private ServiceDirectoryRepository serviceDirectoryRepository;

    private FastTrackRoutingService fastTrackRoutingService;

    @BeforeEach
    void setUp() {
        fastTrackRoutingService = new FastTrackRoutingService(serviceDirectoryRepository);
    }

    @Test
    void matchesByDepartmentWhenFastTrackServiceExists() {
        Referral referral = referral("R001", "神经内科");
        ServiceDirectory strokeGreen = fastTrackService(101L, "STROKE_GREEN", "神经内科", 10);

        when(serviceDirectoryRepository
                .findByIsFastTrackTrueAndDepartmentAndIsActiveTrueOrderByFastTrackPriorityAsc("神经内科"))
                .thenReturn(List.of(strokeGreen));

        Optional<ServiceDirectory> matched = fastTrackRoutingService.match(referral);

        assertTrue(matched.isPresent());
        assertEquals("STROKE_GREEN", matched.get().getServiceCode());
    }

    @Test
    void picksHighestPriorityWhenMultipleFastTrackMatchesExist() {
        // priority 越小越优先：优先级 10 先于 20
        Referral referral = referral("R002", "心内科");
        ServiceDirectory cardiacEmergency = fastTrackService(201L, "CARDIAC_EMERGENCY", "心内科", 10);
        ServiceDirectory cardioFastTrackBackup = fastTrackService(202L, "CARDIO_BACKUP", "心内科", 20);

        when(serviceDirectoryRepository
                .findByIsFastTrackTrueAndDepartmentAndIsActiveTrueOrderByFastTrackPriorityAsc("心内科"))
                .thenReturn(List.of(cardiacEmergency, cardioFastTrackBackup));

        Optional<ServiceDirectory> matched = fastTrackRoutingService.match(referral);

        assertTrue(matched.isPresent());
        assertEquals("CARDIAC_EMERGENCY", matched.get().getServiceCode());
        assertEquals(10, matched.get().getFastTrackPriority());
    }

    @Test
    void fallbacksToGlobalFastTrackListWhenDepartmentHasNoMatch() {
        // 未知科室找不到，自动回退到全局 fast-track 第一条
        Referral referral = referral("R003", "皮肤科"); // 不存在 fast-track
        ServiceDirectory strokeGreen = fastTrackService(101L, "STROKE_GREEN", "神经内科", 10);
        ServiceDirectory cardiac = fastTrackService(201L, "CARDIAC_EMERGENCY", "心内科", 20);

        when(serviceDirectoryRepository
                .findByIsFastTrackTrueAndDepartmentAndIsActiveTrueOrderByFastTrackPriorityAsc("皮肤科"))
                .thenReturn(List.of());
        when(serviceDirectoryRepository
                .findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc())
                .thenReturn(List.of(strokeGreen, cardiac));

        Optional<ServiceDirectory> matched = fastTrackRoutingService.match(referral);

        assertTrue(matched.isPresent());
        assertEquals("STROKE_GREEN", matched.get().getServiceCode());
    }

    @Test
    void fallbacksToGlobalWhenDepartmentIsNull() {
        // 家医未填科室 → 跳过精确匹配直接全局兜底
        Referral referral = referral("R004", null);
        ServiceDirectory strokeGreen = fastTrackService(101L, "STROKE_GREEN", "神经内科", 10);

        when(serviceDirectoryRepository
                .findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc())
                .thenReturn(List.of(strokeGreen));

        Optional<ServiceDirectory> matched = fastTrackRoutingService.match(referral);

        assertTrue(matched.isPresent());
        assertEquals("STROKE_GREEN", matched.get().getServiceCode());
    }

    @Test
    void fallbacksToGlobalWhenDepartmentIsBlank() {
        Referral referral = referral("R005", "   ");

        when(serviceDirectoryRepository
                .findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc())
                .thenReturn(List.of());

        Optional<ServiceDirectory> matched = fastTrackRoutingService.match(referral);

        assertFalse(matched.isPresent());
    }

    @Test
    void returnsEmptyWhenNoFastTrackServiceConfiguredAtAll() {
        // 全局无 fast-track 配置 → 协调员人工兜底
        Referral referral = referral("R006", "心内科");

        when(serviceDirectoryRepository
                .findByIsFastTrackTrueAndDepartmentAndIsActiveTrueOrderByFastTrackPriorityAsc("心内科"))
                .thenReturn(List.of());
        when(serviceDirectoryRepository
                .findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc())
                .thenReturn(List.of());

        Optional<ServiceDirectory> matched = fastTrackRoutingService.match(referral);

        assertFalse(matched.isPresent());
    }

    // ─── helpers ──────────────────────────────────────────────

    private Referral referral(String referralNo, String targetDepartment) {
        Referral r = new Referral();
        r.setReferralNo(referralNo);
        r.setTargetDepartment(targetDepartment);
        return r;
    }

    private ServiceDirectory fastTrackService(Long id, String code, String department, int priority) {
        ServiceDirectory s = new ServiceDirectory();
        s.setId(id);
        s.setServiceCode(code);
        s.setServiceName(code + " 服务线");
        s.setDepartment(department);
        s.setIsFastTrack(true);
        s.setFastTrackPriority(priority);
        s.setIsActive(true);
        return s;
    }
}
