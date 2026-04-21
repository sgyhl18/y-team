package com.hgi.healtharchive.domain.plan.service;

import com.hgi.healtharchive.domain.audit.HealthEventLogService;
import com.hgi.healtharchive.domain.bundle.service.BundleLifecycleService;
import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.PlanChangeLogRepository;
import com.hgi.healtharchive.domain.plan.PlanChangeLog;
import com.hgi.healtharchive.domain.plan.event.PlanActivated;
import com.hgi.healtharchive.domain.plan.event.PlanClosed;
import com.hgi.healtharchive.domain.plan.event.PlanCreated;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyDecision;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyRecord;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PlanLifecycleServiceTest {

    @Mock PersonalActionPlanRepository planRepo;
    @Mock BusinessIdempotencyService idempotencyService;
    @Mock ApplicationEventPublisher publisher;
    @Mock HealthEventLogService eventLog;
    @Mock PlanChangeLogRepository changeLogRepo;
    @Mock BundleLifecycleService bundleLifecycle;

    PlanLifecycleService service;

    @BeforeEach
    void setup() {
        service = new PlanLifecycleService(planRepo, idempotencyService, publisher, eventLog,
                changeLogRepo, bundleLifecycle);
    }

    // ── Task 06: createOrGetDraft ──────────────────────────────────────

    @Test
    void createOrGetDraft_whenNoExisting_createsDraftAndPublishesEvent() {
        BusinessIdempotencyRecord mockRecord = mock(BusinessIdempotencyRecord.class);
        BusinessIdempotencyDecision dec =
                new BusinessIdempotencyDecision(false, "PLAN|li_mother|CHRONIC_DUAL_CONTROL_PLAN",
                        null, null, "ACTION_PLAN", 1, mockRecord);

        when(idempotencyService.tryReservePlan("li_mother", "CHRONIC_DUAL_CONTROL_PLAN"))
                .thenReturn(dec);
        when(planRepo.findFirstByPersonaKeyAndPlanCodeAndStatusIn(anyString(), anyString(), anyCollection()))
                .thenReturn(Optional.empty());
        when(planRepo.save(any(PersonalActionPlan.class))).thenAnswer(inv -> {
            PersonalActionPlan p = inv.getArgument(0);
            p.setPlanId(123L);
            return p;
        });

        PersonalActionPlan result = service.createOrGetDraft(
                "li_mother", "CHRONIC_DUAL_CONTROL_PLAN", "ASSESSMENT", 70);

        assertEquals(123L, result.getPlanId());
        assertEquals("DRAFT", result.getStatus());
        assertEquals("ASSESSMENT", result.getCurrentPhase());

        ArgumentCaptor<PlanCreated> ev = ArgumentCaptor.forClass(PlanCreated.class);
        verify(publisher).publishEvent(ev.capture());
        assertEquals(123L, ev.getValue().planId());
        assertEquals("CHRONIC_DUAL_CONTROL_PLAN", ev.getValue().planCode());
    }

    @Test
    void createOrGetDraft_whenExistingActive_returnsExistingWithoutEvent() {
        PersonalActionPlan existing = PersonalActionPlan.builder()
                .planId(999L).personaKey("li_mother").planCode("CHRONIC_DUAL_CONTROL_PLAN")
                .status("ACTIVE").currentPhase("MAINTENANCE").build();

        when(planRepo.findFirstByPersonaKeyAndPlanCodeAndStatusIn(anyString(), anyString(), anyCollection()))
                .thenReturn(Optional.of(existing));

        PersonalActionPlan result = service.createOrGetDraft(
                "li_mother", "CHRONIC_DUAL_CONTROL_PLAN", "ASSESSMENT", 70);

        assertEquals(999L, result.getPlanId());
        verify(publisher, never()).publishEvent(any(PlanCreated.class));
        verify(planRepo, never()).save(any());
    }

    // ── Task 07: activate ─────────────────────────────────────────────

    @Test
    void activate_whenDraft_movesToActiveAndPublishesEventAndWritesEventLog() {
        PersonalActionPlan draft = PersonalActionPlan.builder()
                .planId(321L).personaKey("li_mother").planCode("CHRONIC_DUAL_CONTROL_PLAN")
                .status("DRAFT").currentPhase("ASSESSMENT").build();
        when(planRepo.findById(321L)).thenReturn(Optional.of(draft));
        when(planRepo.save(any(PersonalActionPlan.class))).thenAnswer(inv -> inv.getArgument(0));

        PersonalActionPlan result = service.activate(321L);

        assertEquals("ACTIVE", result.getStatus());
        assertNotNull(result.getEffectiveAt());

        ArgumentCaptor<PlanActivated> ev = ArgumentCaptor.forClass(PlanActivated.class);
        verify(publisher).publishEvent(ev.capture());
        assertEquals(321L, ev.getValue().planId());

        verify(eventLog).logEvent(eq("li_mother"), eq("PLAN_ACTIVATED"), eq("plan"),
                eq("321"), anyString(), anyString());
    }

    @Test
    void activate_whenAlreadyActive_idempotentNoOp() {
        PersonalActionPlan active = PersonalActionPlan.builder()
                .planId(321L).status("ACTIVE").build();
        when(planRepo.findById(321L)).thenReturn(Optional.of(active));

        PersonalActionPlan result = service.activate(321L);

        assertEquals("ACTIVE", result.getStatus());
        verify(publisher, never()).publishEvent(any());
        verify(eventLog, never()).logEvent(any(), any(), any(), any(), any(), any());
    }

    // ── Task 08: close ────────────────────────────────────────────────

    @Test
    void close_whenActive_completesAndPublishesEventAndWritesEventLog() {
        PersonalActionPlan active = PersonalActionPlan.builder()
                .planId(555L).personaKey("li_mother").planCode("CHRONIC_DUAL_CONTROL_PLAN")
                .status("ACTIVE").build();
        when(planRepo.findById(555L)).thenReturn(Optional.of(active));
        when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PersonalActionPlan result = service.close(555L, "COMPLETED", "目标达成，结案");

        assertEquals("COMPLETED", result.getStatus());
        assertNotNull(result.getClosedAt());
        assertNotNull(result.getCompletedAt());
        assertEquals("COMPLETED", result.getCloseReasonCode());

        ArgumentCaptor<PlanClosed> ev = ArgumentCaptor.forClass(PlanClosed.class);
        verify(publisher).publishEvent(ev.capture());
        assertEquals("COMPLETED", ev.getValue().closeCode());

        verify(eventLog).logEvent(eq("li_mother"), eq("PLAN_CLOSED"), eq("plan"),
                eq("555"), anyString(), anyString());
    }

    @Test
    void close_withCancelled_setsStatusCancelledAndNoCompletedAt() {
        PersonalActionPlan active = PersonalActionPlan.builder()
                .planId(556L).status("ACTIVE").personaKey("li_mother").planCode("P1").build();
        when(planRepo.findById(556L)).thenReturn(Optional.of(active));
        when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PersonalActionPlan r = service.close(556L, "CANCELLED", "患者放弃");

        assertEquals("CANCELLED", r.getStatus());
        assertNull(r.getCompletedAt());
    }

    @Test
    void close_withInvalidCloseCode_throws() {
        assertThrows(IllegalArgumentException.class, () -> service.close(557L, "FOO", null));
    }

    // ── Phase 3 新增:close 带 operator 写 plan_change_log ──────────────

    @Test
    void close_withOperator_writesPlanChangeLog() {
        PersonalActionPlan active = PersonalActionPlan.builder()
                .planId(600L).personaKey("li_mother").planCode("CHRONIC_DUAL_CONTROL_PLAN")
                .status("ACTIVE").currentPhase("MAINTENANCE").build();
        when(planRepo.findById(600L)).thenReturn(Optional.of(active));
        when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service.close(600L, "COMPLETED", "患者目标达成", "admin01", "ADMIN");

        ArgumentCaptor<PlanChangeLog> cap = ArgumentCaptor.forClass(PlanChangeLog.class);
        verify(changeLogRepo).save(cap.capture());
        assertEquals("PLAN_CLOSE", cap.getValue().getChangeType());
        assertEquals(600L, cap.getValue().getPlanId());
        assertEquals("admin01", cap.getValue().getOperatorId());
        assertEquals("ADMIN", cap.getValue().getOperatorRole());
        assertEquals("COMPLETED", cap.getValue().getReasonCode());
    }

    @Test
    void close_backwardCompat_operatorDefaultsToSystem() {
        PersonalActionPlan active = PersonalActionPlan.builder()
                .planId(601L).personaKey("li_mother").planCode("P1")
                .status("ACTIVE").build();
        when(planRepo.findById(601L)).thenReturn(Optional.of(active));
        when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service.close(601L, "COMPLETED", "auto"); // 旧签名

        ArgumentCaptor<PlanChangeLog> cap = ArgumentCaptor.forClass(PlanChangeLog.class);
        verify(changeLogRepo).save(cap.capture());
        assertEquals("SYSTEM", cap.getValue().getOperatorId());
        assertEquals("SYSTEM", cap.getValue().getOperatorRole());
    }

    @Test
    void close_releasesIdempotencyLock() {
        // A1 fix 验证:close 后应调 releasePlan 释放幂等锁
        PersonalActionPlan active = PersonalActionPlan.builder()
                .planId(602L).personaKey("li_mother").planCode("CHRONIC_DUAL_CONTROL_PLAN")
                .status("ACTIVE").build();
        when(planRepo.findById(602L)).thenReturn(Optional.of(active));
        when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service.close(602L, "CANCELLED", "test release", "admin01", "ADMIN");

        verify(idempotencyService).releasePlan("li_mother", "CHRONIC_DUAL_CONTROL_PLAN");
    }

    @Test
    void close_whenAlreadyTerminal_doesNotReleaseAgain() {
        // 幂等:已终态 plan 再 close,early-return 不再调 releasePlan
        PersonalActionPlan cancelled = PersonalActionPlan.builder()
                .planId(603L).personaKey("li_mother").planCode("P1")
                .status("CANCELLED").build();
        when(planRepo.findById(603L)).thenReturn(Optional.of(cancelled));

        service.close(603L, "CANCELLED", "already closed", "admin01", "ADMIN");

        verify(idempotencyService, never()).releasePlan(any(), any());
        verify(bundleLifecycle, never()).cascadeCloseByPlan(any(), any(), any());
    }

    @Test
    void close_cascadesToChildBundles() {
        // 方案 B · Plan close 应触发 bundleLifecycle.cascadeCloseByPlan
        PersonalActionPlan active = PersonalActionPlan.builder()
                .planId(604L).personaKey("li_mother").planCode("P1")
                .status("ACTIVE").build();
        when(planRepo.findById(604L)).thenReturn(Optional.of(active));
        when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(bundleLifecycle.cascadeCloseByPlan(eq(604L), eq("admin01"), eq("ADMIN")))
                .thenReturn(2);  // 模拟级联关了 2 个 bundle

        service.close(604L, "CANCELLED", "test cascade", "admin01", "ADMIN");

        verify(bundleLifecycle).cascadeCloseByPlan(604L, "admin01", "ADMIN");
        // cascade 发生在 releasePlan 之前(保证 bundle 锁先释放 + plan 锁后释放顺序)
        verify(idempotencyService).releasePlan("li_mother", "P1");
    }
}
