package com.hgi.healtharchive.domain.specialistsummary;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.crossend.Referral;
import com.hgi.healtharchive.domain.crossend.ReferralRepository;
import com.hgi.healtharchive.domain.referralcenter.FollowupAutoCreateService;
import com.hgi.healtharchive.domain.referralcenter.ReferralStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * V2.2.1-rev S53: SpecialistSummaryService 业务规则测试。
 *
 * 覆盖矩阵：
 *   - 字段白名单：visitType / keyFindings / source 非法值拒绝
 *   - keyFindings 必须至少 1 项
 *   - note 超过 500 字拒绝
 *   - 状态流转：SCHEDULED/IN_PROGRESS 填写后自动推进到 SPECIALIST_DONE 并触发派单
 *   - 已在 SPECIALIST_DONE 填写 = 修订模式，不推进状态、不重复派单
 *   - CLOSED 状态不允许填写
 *   - 修订覆盖（B5）：第二次填写覆盖第一次值
 *   - 代填（B4）：PROXY_BY_COORDINATOR source 正常接受但记录 warn 日志
 *   - specialist_summary_complete flag：三字段齐全时为 true
 *   - Token 已用 → 抛 CONFLICT（通过 tokenService mock）
 */
@ExtendWith(MockitoExtension.class)
class SpecialistSummaryServiceTest {

    @Mock private ReferralRepository referralRepository;
    @Mock private SpecialistSummaryTokenService tokenService;
    @Mock private FollowupAutoCreateService followupAutoCreateService;

    private SpecialistFollowupPlanValidator followupPlanValidator;
    private ObjectMapper objectMapper;
    private SpecialistSummaryService service;

    @BeforeEach
    void setUp() {
        followupPlanValidator = new SpecialistFollowupPlanValidator();
        objectMapper = new ObjectMapper();
        service = new SpecialistSummaryService(
                referralRepository,
                tokenService,
                followupPlanValidator,
                followupAutoCreateService,
                objectMapper
        );
        lenient().when(referralRepository.save(any(Referral.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    // ──────────────── 正常路径 ────────────────

    @Test
    void fillsSummarySuccessfullyAndAdvancesStatusFromScheduledToSpecialistDone() {
        SpecialistSummaryToken token = mockValidToken(100L, "dr_zhang_001");
        Referral referral = baseReferral(100L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(100L)).thenReturn(Optional.of(referral));

        Referral result = service.fillSummary("TOK001", validRequest(), "1.2.3.4", "Mozilla/5.0");

        assertEquals(ReferralStatus.SPECIALIST_DONE, result.getStatus());
        assertNotNull(result.getSpecialistReportReceivedAt());
        assertEquals("OUTPATIENT_INITIAL", result.getSpecialistSummaryVisitType());
        assertNotNull(result.getSpecialistSummaryKeyFindings());
        assertNotNull(result.getSpecialistSummaryFollowupPlan());
        assertTrue(result.getSpecialistSummaryComplete());
        assertEquals("dr_zhang_001", result.getSpecialistSummaryFilledBy());
        assertEquals("HIS_IFRAME", result.getSpecialistSummarySource());
        // 规则 11 自动派单应被调用（因为从 SCHEDULED → SPECIALIST_DONE 是首次推进）
        verify(followupAutoCreateService, times(1)).evaluate(any(Referral.class));
    }

    @Test
    void fillsInSpecialistDoneModeDoesNotReadvanceStatusOrTriggerFollowup() {
        // 修订模式：referral 已经是 SPECIALIST_DONE，再次填写应该只写字段，不推进、不派单
        SpecialistSummaryToken token = mockValidToken(101L, "dr_wang");
        Referral referral = baseReferral(101L, ReferralStatus.SPECIALIST_DONE);
        referral.setSpecialistReportReceivedAt(LocalDateTime.now().minusHours(1));
        // 首次已填
        referral.setSpecialistSummaryFilledAt(LocalDateTime.now().minusHours(1));
        referral.setSpecialistSummaryVisitType("OUTPATIENT_INITIAL");

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(101L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setVisitType("OUTPATIENT_FOLLOWUP");  // 修订为复诊
        Referral result = service.fillSummary("TOK002", req, "1.2.3.4", "ua");

        assertEquals(ReferralStatus.SPECIALIST_DONE, result.getStatus());  // 状态不变
        assertEquals("OUTPATIENT_FOLLOWUP", result.getSpecialistSummaryVisitType());  // 字段已更新
        verify(followupAutoCreateService, never()).evaluate(any());  // 不再触发派单
    }

    @Test
    void fillsInReferringBackStateAllowedWithoutStatusChange() {
        // REFERRING_BACK 状态允许填写（补填或修订）
        SpecialistSummaryToken token = mockValidToken(102L, "dr_li");
        Referral referral = baseReferral(102L, ReferralStatus.REFERRING_BACK);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(102L)).thenReturn(Optional.of(referral));

        assertDoesNotThrow(() -> service.fillSummary("TOK003", validRequest(), "1.2.3.4", "ua"));
    }

    // ──────────────── 状态校验 ────────────────

    @Test
    void rejectsFillWhenReferralIsPending() {
        SpecialistSummaryToken token = mockValidToken(200L, "dr_zhang");
        Referral referral = baseReferral(200L, ReferralStatus.PENDING);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(200L)).thenReturn(Optional.of(referral));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", validRequest(), "1.2.3.4", "ua"));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void rejectsFillWhenReferralIsClosed() {
        SpecialistSummaryToken token = mockValidToken(201L, "dr_wang");
        Referral referral = baseReferral(201L, ReferralStatus.CLOSED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(201L)).thenReturn(Optional.of(referral));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", validRequest(), "1.2.3.4", "ua"));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void rejectsFillWhenReferralNotFound() {
        SpecialistSummaryToken token = mockValidToken(999L, "dr_zhang");

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(999L)).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", validRequest(), "1.2.3.4", "ua"));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    // ──────────────── 字段白名单校验 ────────────────

    @Test
    void rejectsInvalidVisitType() {
        SpecialistSummaryToken token = mockValidToken(300L, "dr_zhang");
        Referral referral = baseReferral(300L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(300L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setVisitType("TELEMEDICINE");  // 非法

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", req, "1.2.3.4", "ua"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("visitType"));
    }

    @Test
    void rejectsEmptyKeyFindings() {
        SpecialistSummaryToken token = mockValidToken(301L, "dr_zhang");
        Referral referral = baseReferral(301L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(301L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setKeyFindings(List.of());  // 空列表

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", req, "1.2.3.4", "ua"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void rejectsInvalidKeyFinding() {
        SpecialistSummaryToken token = mockValidToken(302L, "dr_zhang");
        Referral referral = baseReferral(302L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(302L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setKeyFindings(List.of("CONFIRMED", "COMPLICATION_FOUND"));  // 第二个非法

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", req, "1.2.3.4", "ua"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason() != null && ex.getReason().contains("keyFindings"));
    }

    @Test
    void rejectsOversizedNote() {
        SpecialistSummaryToken token = mockValidToken(303L, "dr_zhang");
        Referral referral = baseReferral(303L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(303L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setNote("a".repeat(501));  // 超 500 字

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", req, "1.2.3.4", "ua"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void rejectsInvalidSource() {
        SpecialistSummaryToken token = mockValidToken(304L, "dr_zhang");
        Referral referral = baseReferral(304L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(304L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setSource("FRAUD_BOT");  // 非法

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", req, "1.2.3.4", "ua"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void defaultsSourceToHisIframeWhenOmitted() {
        SpecialistSummaryToken token = mockValidToken(305L, "dr_zhang");
        Referral referral = baseReferral(305L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(305L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setSource(null);

        Referral result = service.fillSummary("TOK", req, "1.2.3.4", "ua");

        assertEquals("HIS_IFRAME", result.getSpecialistSummarySource());
    }

    @Test
    void acceptsProxyByCoordinatorSource() {
        // B4: 允许代填，source=PROXY_BY_COORDINATOR 正常接受
        SpecialistSummaryToken token = mockValidToken(306L, "coord_42");
        Referral referral = baseReferral(306L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(306L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setSource("PROXY_BY_COORDINATOR");

        Referral result = service.fillSummary("TOK", req, "1.2.3.4", "ua");

        assertEquals("PROXY_BY_COORDINATOR", result.getSpecialistSummarySource());
        assertTrue(result.getSpecialistSummaryComplete());
    }

    // ──────────────── specialist_summary_complete 标记 ────────────────

    @Test
    void summaryCompleteFlagSetTrueWhenAllThreeFieldsPresent() {
        SpecialistSummaryToken token = mockValidToken(400L, "dr_zhang");
        Referral referral = baseReferral(400L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(400L)).thenReturn(Optional.of(referral));

        Referral result = service.fillSummary("TOK", validRequest(), "1.2.3.4", "ua");

        assertTrue(result.getSpecialistSummaryComplete());
    }

    @Test
    void summaryCompleteFlagFalseWhenFollowupPlanMissing() {
        SpecialistSummaryToken token = mockValidToken(401L, "dr_zhang");
        Referral referral = baseReferral(401L, ReferralStatus.SCHEDULED);

        when(tokenService.consumeAndGet(anyString(), anyString(), anyString())).thenReturn(token);
        when(referralRepository.findById(401L)).thenReturn(Optional.of(referral));

        FillSummaryRequest req = validRequest();
        req.setFollowupPlan(null);  // plan 留空

        Referral result = service.fillSummary("TOK", req, "1.2.3.4", "ua");

        assertFalse(result.getSpecialistSummaryComplete());  // 三字段缺一即 false
    }

    // ──────────────── Token 异常传导 ────────────────

    @Test
    void propagatesTokenConsumeFailureAsConflict() {
        when(tokenService.consumeAndGet(anyString(), anyString(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "token 已使用，不能重复填写"));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", validRequest(), "1.2.3.4", "ua"));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        // referralRepository 不应该被查，因为 token 先失败
        verify(referralRepository, never()).findById(any());
    }

    @Test
    void propagatesExpiredTokenAsGone() {
        when(tokenService.consumeAndGet(anyString(), anyString(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.GONE, "token 已过期"));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.fillSummary("TOK", validRequest(), "1.2.3.4", "ua"));
        assertEquals(HttpStatus.GONE, ex.getStatusCode());
    }

    // ──────────────── helpers ────────────────

    private SpecialistSummaryToken mockValidToken(Long referralId, String specialistId) {
        SpecialistSummaryToken t = new SpecialistSummaryToken();
        t.setToken("TOK_MOCK_" + referralId);
        t.setReferralId(referralId);
        t.setSpecialistId(specialistId);
        t.setIssuedAt(LocalDateTime.now().minusMinutes(5));
        t.setExpiresAt(LocalDateTime.now().plusHours(4));
        return t;
    }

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
        r.setSpecialistSummaryComplete(false);
        r.setSpecialistSummaryReminderCount(0);
        return r;
    }

    private FillSummaryRequest validRequest() {
        FillSummaryRequest req = new FillSummaryRequest();
        req.setVisitType("OUTPATIENT_INITIAL");
        req.setKeyFindings(List.of("CONFIRMED", "NEEDS_MEDICATION_ADJUST"));
        req.setFollowupPlan(new SpecialistFollowupPlan(
            "1M",
            List.of(new SpecialistFollowupPlan.MonitorMetric("HBA1C", "<7.5%")),
            List.of(new SpecialistFollowupPlan.MedicationAdjust("NEW", "二甲双胍 1.0g bid", null)),
            "GP",
            null
        ));
        req.setNote("患者依从性可，建议家医每月随访");
        req.setSource("HIS_IFRAME");
        return req;
    }
}
