package com.hgi.healtharchive.domain.crossend;

import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.referralcenter.FastTrackRoutingService;
import com.hgi.healtharchive.domain.referralcenter.ReferralStatus;
import com.hgi.healtharchive.domain.referralcenter.ServiceDirectory;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * V2.2 规则 9 + B2 + B4: CrossEndService.createReferral 车道判定 + consult_mode 守卫测试。
 *
 * 覆盖矩阵（锁死）：
 *
 * 车道判定 6 象限：
 *   (CRITICAL, red_flag=任意)  → RED   + FAST_TRACKED
 *   (URGENT,   red_flag=TRUE)  → RED   + FAST_TRACKED（红旗升级）
 *   (URGENT,   red_flag=FALSE) → YELLOW + PENDING
 *   (ROUTINE,  red_flag=TRUE)  → RED   + FAST_TRACKED（红旗升级）
 *   (ROUTINE,  red_flag=FALSE) → GREEN + PENDING
 *
 * consult_mode 守卫：
 *   OFFLINE / REMOTE / ADVICE → 接受
 *   HYBRID / 任何非法值       → BAD_REQUEST（拒绝）
 *   REMOTE  → consultSlaHours = 24
 *   ADVICE  → consultSlaHours = 48
 *   OFFLINE → consultSlaHours = null（由车道 SLA 决定）
 *
 * legacy 兼容：
 *   urgency="urgent" 无 urgencyLevel → URGENT
 *   urgency="normal" 无 urgencyLevel → ROUTINE
 */
@ExtendWith(MockitoExtension.class)
class CrossEndServiceTest {

    @Mock private FollowupTaskRepository followupTaskRepo;
    @Mock private ProfileTaskRepository profileTaskRepo;
    @Mock private ReferralRepository referralRepo;
    @Mock private ServiceCompletionRepository completionRepo;
    @Mock private SystemNotificationService notificationService;
    @Mock private FastTrackRoutingService fastTrackRoutingService;

    private CrossEndService crossEndService;

    @BeforeEach
    void setUp() {
        crossEndService = new CrossEndService(
                followupTaskRepo,
                profileTaskRepo,
                referralRepo,
                completionRepo,
                notificationService,
                fastTrackRoutingService
        );
        // 默认 save 行为：回传带 id 的 referral / profileTask，避免 NPE
        lenient().when(referralRepo.save(any(Referral.class))).thenAnswer(inv -> {
            Referral r = inv.getArgument(0);
            if (r.getId() == null) r.setId(1L);
            return r;
        });
        lenient().when(profileTaskRepo.save(any(ProfileTask.class))).thenAnswer(inv -> {
            ProfileTask t = inv.getArgument(0);
            if (t.getId() == null) t.setId(101L);
            return t;
        });
        // 默认 fast-track 不匹配（不影响非红通测试）
        lenient().when(fastTrackRoutingService.match(any(Referral.class))).thenReturn(Optional.empty());
    }

    // ──────────────── 车道判定六象限 ────────────────

    @Test
    void laneRedWhenUrgencyCriticalWithoutRedFlag() {
        // B2: CRITICAL 即使未勾红旗也自动升级红通
        Referral result = crossEndService.createReferral("doc_main", reqWith("CRITICAL", false, "OFFLINE"));

        assertEquals("RED", result.getLane());
        assertEquals(ReferralStatus.FAST_TRACKED, result.getStatus());
        assertEquals("CRITICAL", result.getUrgencyLevel());
        assertFalse(result.getIsRedFlag());
    }

    @Test
    void laneRedWhenUrgencyCriticalWithRedFlag() {
        Referral result = crossEndService.createReferral("doc_main", reqWith("CRITICAL", true, "OFFLINE"));

        assertEquals("RED", result.getLane());
        assertEquals(ReferralStatus.FAST_TRACKED, result.getStatus());
        assertTrue(result.getIsRedFlag());
    }

    @Test
    void laneRedWhenUrgentWithRedFlag() {
        // 红旗独立于紧急度：URGENT + red_flag 仍进红通
        Referral result = crossEndService.createReferral("doc_main", reqWith("URGENT", true, "OFFLINE"));

        assertEquals("RED", result.getLane());
        assertEquals(ReferralStatus.FAST_TRACKED, result.getStatus());
        assertEquals("URGENT", result.getUrgencyLevel());
        assertTrue(result.getIsRedFlag());
    }

    @Test
    void laneYellowWhenUrgentWithoutRedFlag() {
        // 仅"紧急"无红旗 → 黄色优先分流
        Referral result = crossEndService.createReferral("doc_main", reqWith("URGENT", false, "OFFLINE"));

        assertEquals("YELLOW", result.getLane());
        assertEquals(ReferralStatus.PENDING, result.getStatus());
        assertEquals("URGENT", result.getUrgencyLevel());
    }

    @Test
    void laneRedWhenRoutineWithRedFlag() {
        // 红旗优先级最高：ROUTINE + red_flag 也升红通
        Referral result = crossEndService.createReferral("doc_main", reqWith("ROUTINE", true, "OFFLINE"));

        assertEquals("RED", result.getLane());
        assertEquals(ReferralStatus.FAST_TRACKED, result.getStatus());
    }

    @Test
    void laneGreenWhenRoutineWithoutRedFlag() {
        Referral result = crossEndService.createReferral("doc_main", reqWith("ROUTINE", false, "OFFLINE"));

        assertEquals("GREEN", result.getLane());
        assertEquals(ReferralStatus.PENDING, result.getStatus());
    }

    // ──────────────── consult_mode 守卫 ────────────────

    @Test
    void rejectsHybridConsultMode() {
        // B4: HYBRID 一律拒绝
        Map<String, Object> req = reqWith("ROUTINE", false, "HYBRID");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> crossEndService.createReferral("doc_main", req));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("HYBRID"));
        verify(referralRepo, never()).save(any(Referral.class));
    }

    @Test
    void rejectsInvalidConsultModeValue() {
        Map<String, Object> req = reqWith("ROUTINE", false, "VIDEO_FOO");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> crossEndService.createReferral("doc_main", req));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void acceptsOfflineConsultModeAndLeavesSlaHoursNull() {
        Referral result = crossEndService.createReferral("doc_main", reqWith("ROUTINE", false, "OFFLINE"));

        assertEquals("OFFLINE", result.getConsultMode());
        assertNull(result.getConsultSlaHours());
    }

    @Test
    void remoteConsultModeSets24HourSla() {
        Referral result = crossEndService.createReferral("doc_main", reqWith("ROUTINE", false, "REMOTE"));

        assertEquals("REMOTE", result.getConsultMode());
        assertEquals(24, result.getConsultSlaHours());
    }

    @Test
    void adviceConsultModeSets48HourSla() {
        Referral result = crossEndService.createReferral("doc_main", reqWith("ROUTINE", false, "ADVICE"));

        assertEquals("ADVICE", result.getConsultMode());
        assertEquals(48, result.getConsultSlaHours());
    }

    @Test
    void defaultsToOfflineWhenConsultModeOmitted() {
        Map<String, Object> req = baseReq();
        req.put("urgencyLevel", "ROUTINE");
        // 不设置 consultMode，走默认 OFFLINE

        Referral result = crossEndService.createReferral("doc_main", req);

        assertEquals("OFFLINE", result.getConsultMode());
    }

    // ──────────────── legacy 兼容层 ────────────────

    @Test
    void legacyUrgencyUrgentMapsToUrgentLevel() {
        // 旧前端只传 urgency="urgent"，不传 urgencyLevel
        Map<String, Object> req = baseReq();
        req.put("urgency", "urgent");

        Referral result = crossEndService.createReferral("doc_main", req);

        assertEquals("URGENT", result.getUrgencyLevel());
        assertEquals("YELLOW", result.getLane());
    }

    @Test
    void legacyUrgencyNormalMapsToRoutineLevel() {
        Map<String, Object> req = baseReq();
        req.put("urgency", "normal");

        Referral result = crossEndService.createReferral("doc_main", req);

        assertEquals("ROUTINE", result.getUrgencyLevel());
        assertEquals("GREEN", result.getLane());
    }

    @Test
    void urgencyLevelOverridesLegacyUrgencyWhenBothPresent() {
        // 同时传 urgencyLevel + legacy urgency，应以 urgencyLevel 为准
        Map<String, Object> req = baseReq();
        req.put("urgencyLevel", "CRITICAL");
        req.put("urgency", "normal"); // legacy 应被忽略

        Referral result = crossEndService.createReferral("doc_main", req);

        assertEquals("CRITICAL", result.getUrgencyLevel());
        assertEquals("RED", result.getLane());
    }

    @Test
    void legacyUrgencyFieldAlsoUpdatedForBackwardCompat() {
        // 写新 urgencyLevel 时应同步更新 legacy urgency 字段（兼容期）
        Referral critical = crossEndService.createReferral("doc_main", reqWith("CRITICAL", false, "OFFLINE"));
        assertEquals("urgent", critical.getUrgency());

        Referral urgent = crossEndService.createReferral("doc_main", reqWith("URGENT", false, "OFFLINE"));
        assertEquals("urgent", urgent.getUrgency());

        Referral routine = crossEndService.createReferral("doc_main", reqWith("ROUTINE", false, "OFFLINE"));
        assertEquals("normal", routine.getUrgency());
    }

    @Test
    void rejectsInvalidUrgencyLevelValue() {
        Map<String, Object> req = baseReq();
        req.put("urgencyLevel", "SUPER_URGENT"); // 非法值

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> crossEndService.createReferral("doc_main", req));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    // ──────────────── 规则 10: 红通自动匹配 fast-track ────────────────

    @Test
    void redLaneTriggersFastTrackMatch() {
        // 红通时应自动调用 fastTrackRoutingService.match
        ServiceDirectory strokeGreen = new ServiceDirectory();
        strokeGreen.setId(101L);
        strokeGreen.setServiceCode("STROKE_GREEN");
        strokeGreen.setServiceName("卒中绿道");
        strokeGreen.setHospitalName("市第一人民医院");

        when(fastTrackRoutingService.match(any(Referral.class))).thenReturn(Optional.of(strokeGreen));

        Referral result = crossEndService.createReferral("doc_main", reqWith("CRITICAL", false, "OFFLINE"));

        verify(fastTrackRoutingService).match(any(Referral.class));
        assertEquals(101L, result.getTargetServiceId());
        assertEquals("市第一人民医院", result.getTargetInstitution());
    }

    @Test
    void nonRedLaneDoesNotTriggerFastTrackMatch() {
        crossEndService.createReferral("doc_main", reqWith("URGENT", false, "OFFLINE"));

        verify(fastTrackRoutingService, never()).match(any(Referral.class));
    }

    @Test
    void fastTrackMatchNoopWhenReferralAlreadyHasInstitution() {
        // 家医已填 target_institution，fast-track 匹配不应覆盖
        ServiceDirectory strokeGreen = new ServiceDirectory();
        strokeGreen.setId(101L);
        strokeGreen.setHospitalName("市第一人民医院");

        when(fastTrackRoutingService.match(any(Referral.class))).thenReturn(Optional.of(strokeGreen));

        Map<String, Object> req = reqWith("CRITICAL", false, "OFFLINE");
        req.put("targetInstitution", "市第二人民医院"); // 家医预指定

        Referral result = crossEndService.createReferral("doc_main", req);

        assertEquals(101L, result.getTargetServiceId()); // service_id 会设置
        assertEquals("市第二人民医院", result.getTargetInstitution()); // 但 institution 不覆盖
    }

    // ──────────────── helpers ────────────────

    private Map<String, Object> baseReq() {
        Map<String, Object> req = new HashMap<>();
        req.put("patientKey", "li_mother");
        req.put("targetDepartment", "心内科");
        req.put("reason", "测试转诊");
        return req;
    }

    private Map<String, Object> reqWith(String urgencyLevel, boolean isRedFlag, String consultMode) {
        Map<String, Object> req = baseReq();
        req.put("urgencyLevel", urgencyLevel);
        req.put("isRedFlag", isRedFlag);
        req.put("consultMode", consultMode);
        return req;
    }
}
