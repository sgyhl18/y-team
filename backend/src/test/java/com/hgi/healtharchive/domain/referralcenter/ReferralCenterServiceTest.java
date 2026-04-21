package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.domain.crossend.Referral;
import com.hgi.healtharchive.domain.crossend.ReferralRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

/**
 * V2.2 规则 3+4+B5 + 闭环 4 条件测试。
 *
 * updateDepartment (B5):
 *   - 缺 targetDepartment / reasonCode / reasonText 任一 → BAD_REQUEST
 *   - reasonCode 不在白名单 → BAD_REQUEST
 *   - 合法输入 → 写入 department_modified + reason_code + reason_text + 时间戳
 *
 * requireStatus (规则 4 串行状态):
 *   - routeReferral: 只能在 PENDING / ROUTING
 *   - scheduleReferral: 只能在 DIRECT_BOOKING / TRIAGING / FAST_TRACKED
 *   - markSpecialistDone: 只能在 SCHEDULED / IN_PROGRESS
 *   - closeReferral: 只能在 SPECIALIST_DONE / REFERRING_BACK
 *
 * closeReferral (V2 第 5 条闭环 4 条件):
 *   - 缺 specialist_report_received_at → CONFLICT
 *   - 缺 gp_followup 和 referral_back_date → CONFLICT
 *   - 缺 patient_notified → CONFLICT
 *   - 缺 next_step_acknowledged → CONFLICT
 *   - 4 条件齐 → CLOSED
 */
@ExtendWith(MockitoExtension.class)
class ReferralCenterServiceTest {

    @Mock private ReferralRepository referralRepository;
    @Mock private ServiceDirectoryRepository serviceDirectoryRepository;
    @Mock private SystemNotificationService notificationService;
    @Mock private FollowupAutoCreateService followupAutoCreateService;

    private ReferralCenterService referralCenterService;

    @BeforeEach
    void setUp() {
        referralCenterService = new ReferralCenterService(
                referralRepository,
                serviceDirectoryRepository,
                notificationService,
                followupAutoCreateService
        );
        lenient().when(referralRepository.save(any(Referral.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    // ──────────────── B5: updateDepartment 双轨校验 ────────────────

    @Test
    void updateDepartmentRejectsWhenTargetDepartmentMissing() {
        Referral existing = baseReferral(1L, ReferralStatus.PENDING);
        when(referralRepository.findById(1L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();
        req.put("reasonCode", "BETTER_SPECIALTY");
        req.put("reasonText", "家医填错科室，应为神经内科");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.updateDepartment(1L, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void updateDepartmentRejectsWhenReasonCodeMissing() {
        Referral existing = baseReferral(2L, ReferralStatus.PENDING);
        when(referralRepository.findById(2L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();
        req.put("targetDepartment", "神经内科");
        req.put("reasonText", "改科室补充说明");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.updateDepartment(2L, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void updateDepartmentRejectsWhenReasonTextMissing() {
        Referral existing = baseReferral(3L, ReferralStatus.PENDING);
        when(referralRepository.findById(3L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();
        req.put("targetDepartment", "神经内科");
        req.put("reasonCode", "BETTER_SPECIALTY");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.updateDepartment(3L, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void updateDepartmentRejectsWhenReasonTextBlank() {
        Referral existing = baseReferral(4L, ReferralStatus.PENDING);
        when(referralRepository.findById(4L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();
        req.put("targetDepartment", "神经内科");
        req.put("reasonCode", "BETTER_SPECIALTY");
        req.put("reasonText", "   "); // 全空格

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.updateDepartment(4L, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void updateDepartmentRejectsInvalidReasonCode() {
        Referral existing = baseReferral(5L, ReferralStatus.PENDING);
        when(referralRepository.findById(5L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();
        req.put("targetDepartment", "神经内科");
        req.put("reasonCode", "WRONG_ENUM"); // 非法值
        req.put("reasonText", "测试非法 reason_code");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.updateDepartment(5L, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("reasonCode"));
    }

    @Test
    void updateDepartmentAcceptsValidInputAndWritesAuditFields() {
        Referral existing = baseReferral(6L, ReferralStatus.PENDING);
        existing.setTargetDepartment("心内科"); // 原始科室
        when(referralRepository.findById(6L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();
        req.put("targetDepartment", "神经内科");
        req.put("reasonCode", "BETTER_SPECIALTY");
        req.put("reasonText", "家医建议心内科，但症状描述符合脑卒中后遗症，转神经内科更合适");
        req.put("coordinatorId", 42L);

        Referral result = referralCenterService.updateDepartment(6L, req);

        assertEquals("神经内科", result.getTargetDepartment());
        assertTrue(result.getDepartmentModified());
        assertEquals("BETTER_SPECIALTY", result.getDepartmentModifiedReasonCode());
        assertTrue(result.getDepartmentModifiedReasonText().contains("神经内科"));
        assertNotNull(result.getDepartmentModifiedAt());
        assertEquals(42L, result.getDepartmentModifiedBy());
    }

    @Test
    void updateDepartmentAcceptsAllFiveReasonCodes() {
        // 验证 5 个合法 enum 全部接受
        String[] validCodes = {
                "SERVICE_MISMATCH",
                "CAPACITY_FULL",
                "BETTER_SPECIALTY",
                "PATIENT_REQUEST",
                "OTHER"
        };
        for (int i = 0; i < validCodes.length; i++) {
            long id = 100 + i;
            Referral existing = baseReferral(id, ReferralStatus.PENDING);
            when(referralRepository.findById(id)).thenReturn(Optional.of(existing));

            Map<String, Object> req = new HashMap<>();
            req.put("targetDepartment", "神经内科");
            req.put("reasonCode", validCodes[i]);
            req.put("reasonText", "测试 " + validCodes[i] + " 枚举接受");

            Referral result = referralCenterService.updateDepartment(id, req);
            assertEquals(validCodes[i], result.getDepartmentModifiedReasonCode());
        }
    }

    // ──────────────── 规则 4: requireStatus 串行状态校验 ────────────────

    @Test
    void routeReferralRejectsWhenStatusNotInPendingOrRouting() {
        Referral existing = baseReferral(10L, ReferralStatus.SCHEDULED); // 错误状态
        when(referralRepository.findById(10L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();
        req.put("lane", "GREEN");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.routeReferral(10L, req));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void scheduleReferralRejectsWhenStatusPending() {
        Referral existing = baseReferral(11L, ReferralStatus.PENDING);
        when(referralRepository.findById(11L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();
        req.put("appointmentTime", "2026-04-20T09:30");
        req.put("appointmentLocation", "门诊 3 楼");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.scheduleReferral(11L, req));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void markSpecialistDoneRejectsWhenStatusPending() {
        Referral existing = baseReferral(12L, ReferralStatus.PENDING);
        when(referralRepository.findById(12L)).thenReturn(Optional.of(existing));

        Map<String, Object> req = new HashMap<>();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.markSpecialistDone(12L, req));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void closeReferralRejectsWhenStatusScheduled() {
        // 闭环前 specialist 未完成，应返回 CONFLICT
        Referral existing = baseReferral(13L, ReferralStatus.SCHEDULED);
        when(referralRepository.findById(13L)).thenReturn(Optional.of(existing));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.closeReferral(13L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    // ──────────────── V2 第 5 条: 闭环 4 条件 ────────────────

    @Test
    void closeReferralRejectsWhenSpecialistReportMissing() {
        Referral existing = baseReferral(20L, ReferralStatus.SPECIALIST_DONE);
        // specialist_report_received_at 为 null
        existing.setGpFollowupScheduled(true);
        existing.setPatientNotified(true);
        existing.setNextStepAcknowledged(true);
        when(referralRepository.findById(20L)).thenReturn(Optional.of(existing));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.closeReferral(20L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("专科摘要"));
    }

    @Test
    void closeReferralRejectsWhenFollowupNotScheduled() {
        Referral existing = baseReferral(21L, ReferralStatus.SPECIALIST_DONE);
        existing.setSpecialistReportReceivedAt(LocalDateTime.now());
        // gp_followup_scheduled = false + referral_back_date = null
        existing.setGpFollowupScheduled(false);
        existing.setPatientNotified(true);
        existing.setNextStepAcknowledged(true);
        when(referralRepository.findById(21L)).thenReturn(Optional.of(existing));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.closeReferral(21L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("基层接续"));
    }

    @Test
    void closeReferralRejectsWhenPatientNotNotified() {
        Referral existing = baseReferral(22L, ReferralStatus.SPECIALIST_DONE);
        existing.setSpecialistReportReceivedAt(LocalDateTime.now());
        existing.setGpFollowupScheduled(true);
        existing.setPatientNotified(false); // 患者未通知
        existing.setNextStepAcknowledged(true);
        when(referralRepository.findById(22L)).thenReturn(Optional.of(existing));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.closeReferral(22L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("患者未通知"));
    }

    @Test
    void closeReferralRejectsWhenPatientNotAcknowledged() {
        Referral existing = baseReferral(23L, ReferralStatus.SPECIALIST_DONE);
        existing.setSpecialistReportReceivedAt(LocalDateTime.now());
        existing.setGpFollowupScheduled(true);
        existing.setPatientNotified(true);
        existing.setNextStepAcknowledged(false); // 患者未确认
        when(referralRepository.findById(23L)).thenReturn(Optional.of(existing));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> referralCenterService.closeReferral(23L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("未确认"));
    }

    @Test
    void closeReferralSucceedsWhenAllFourConditionsMet() {
        Referral existing = baseReferral(24L, ReferralStatus.SPECIALIST_DONE);
        existing.setSpecialistReportReceivedAt(LocalDateTime.now());
        existing.setGpFollowupScheduled(true);
        existing.setPatientNotified(true);
        existing.setNextStepAcknowledged(true);
        when(referralRepository.findById(24L)).thenReturn(Optional.of(existing));

        Referral result = referralCenterService.closeReferral(24L);

        assertEquals(ReferralStatus.CLOSED, result.getStatus());
        assertNotNull(result.getClosedAt());
    }

    @Test
    void closeReferralSucceedsWhenReferralBackDateUsedInsteadOfFollowup() {
        // 二选一：gp_followup_scheduled OR referral_back_date
        Referral existing = baseReferral(25L, ReferralStatus.REFERRING_BACK);
        existing.setSpecialistReportReceivedAt(LocalDateTime.now());
        existing.setGpFollowupScheduled(false);
        existing.setReferralBackDate(LocalDate.now().plusDays(3));
        existing.setPatientNotified(true);
        existing.setNextStepAcknowledged(true);
        when(referralRepository.findById(25L)).thenReturn(Optional.of(existing));

        Referral result = referralCenterService.closeReferral(25L);

        assertEquals(ReferralStatus.CLOSED, result.getStatus());
    }

    // ──────────────── markSpecialistDone 触发自动派单 ────────────────

    @Test
    void markSpecialistDoneTriggersFollowupAutoCreateService() {
        // 验证 V2.2 规则 11 集成：markSpecialistDone 会调用 followupAutoCreateService.evaluate
        Referral existing = baseReferral(30L, ReferralStatus.SCHEDULED);
        when(referralRepository.findById(30L)).thenReturn(Optional.of(existing));
        when(notificationService.getPatientName(anyString())).thenReturn("测试患者");

        Map<String, Object> req = new HashMap<>();
        req.put("specialistReportJson", "{\"summary\":\"调药建议\"}");
        req.put("gpFollowupScheduled", true);
        req.put("patientNotified", true);

        referralCenterService.markSpecialistDone(30L, req);

        // 验证 evaluate 被调用
        org.mockito.Mockito.verify(followupAutoCreateService).evaluate(any(Referral.class));
    }

    // ──────────────── helpers ────────────────

    private Referral baseReferral(Long id, String status) {
        Referral r = new Referral();
        r.setId(id);
        r.setReferralNo("R" + id);
        r.setPatientKey("li_mother");
        r.setDoctorKey("doc_main");
        r.setStatus(status);
        r.setMode("referral");
        r.setUrgency("normal");
        r.setUrgencyLevel("ROUTINE");
        r.setIsRedFlag(false);
        r.setConsultMode("OFFLINE");
        r.setDepartmentModified(false);
        r.setFollowupRequired(false);
        r.setGpFollowupScheduled(false);
        r.setPatientNotified(false);
        r.setNextStepAcknowledged(false);
        return r;
    }
}
