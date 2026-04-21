package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstanceRepository;
import com.hgi.healtharchive.domain.bundle.event.BundleCompleted;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BundleLifecycleServiceTest {

    @Mock ActionBundleInstanceRepository bundleRepo;
    @Mock ActionBundleStepInstanceRepository stepRepo;
    @Mock OverrideLogService overrideLogService;
    @Mock BusinessIdempotencyService idempotencyService;
    @Mock ApplicationEventPublisher publisher;

    BundleLifecycleService service;

    @BeforeEach
    void setup() {
        service = new BundleLifecycleService(bundleRepo, stepRepo, overrideLogService,
                idempotencyService, publisher);
    }

    // ── overrideClose ────────────────────────────────────────────────

    @Test
    void overrideClose_whenActive_cancelsAndLogsAndPublishesEvent() {
        ActionBundleInstance bundle = ActionBundleInstance.builder()
                .bundleInstanceId(100L).bundleCode("HTN_INTENSIVE")
                .personaKey("li_mother").parentPlanId(500L)
                .status("ACTIVE").build();
        when(bundleRepo.findById(100L)).thenReturn(Optional.of(bundle));
        when(bundleRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ActionBundleInstance result = service.overrideClose(100L, "doc_main", "DOCTOR", "患者复诊已达标");

        assertEquals("CANCELLED", result.getStatus());
        verify(overrideLogService).record(
                eq("li_mother"), eq(100L), eq(null),
                eq("MANUAL_CLOSE"), eq("doc_main"), eq("DOCTOR"),
                eq("MANUAL_CLOSE"), eq("患者复诊已达标"), eq("CANCELLED"));

        ArgumentCaptor<Object> ev = ArgumentCaptor.forClass(Object.class);
        verify(publisher).publishEvent(ev.capture());
        assertTrue(ev.getValue() instanceof BundleCompleted);
        assertEquals("CANCELLED", ((BundleCompleted) ev.getValue()).closeCode());
    }

    @Test
    void overrideClose_whenNotActive_throws() {
        ActionBundleInstance bundle = ActionBundleInstance.builder()
                .bundleInstanceId(101L).status("COMPLETED").build();
        when(bundleRepo.findById(101L)).thenReturn(Optional.of(bundle));

        assertThrows(IllegalStateException.class,
                () -> service.overrideClose(101L, "doc_main", "DOCTOR", "reason"));
    }

    @Test
    void overrideClose_whenBlankReason_throws() {
        assertThrows(IllegalArgumentException.class,
                () -> service.overrideClose(100L, "doc_main", "DOCTOR", "  "));
    }

    // ── reactivate ───────────────────────────────────────────────────

    @Test
    void reactivate_fromCancelled_setsActiveAndLogs() {
        ActionBundleInstance bundle = ActionBundleInstance.builder()
                .bundleInstanceId(200L).bundleCode("DM_INTENSIVE")
                .personaKey("li_mother").parentPlanId(500L)
                .status("CANCELLED").build();
        when(bundleRepo.findById(200L)).thenReturn(Optional.of(bundle));
        when(bundleRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ActionBundleInstance result = service.reactivate(200L, "admin01", "ADMIN", "取消错误,恢复");

        assertEquals("ACTIVE", result.getStatus());
        verify(overrideLogService).record(
                eq("li_mother"), eq(200L), eq(null),
                eq("REACTIVATE"), eq("admin01"), eq("ADMIN"),
                eq("REACTIVATE"), eq("取消错误,恢复"), eq("ACTIVE"));
        // reactivate 不发 BundleActivated 事件(保留给 orchestrate)
        verify(publisher, never()).publishEvent(any());
    }

    @Test
    void reactivate_fromActive_throws() {
        ActionBundleInstance bundle = ActionBundleInstance.builder()
                .bundleInstanceId(201L).status("ACTIVE").build();
        when(bundleRepo.findById(201L)).thenReturn(Optional.of(bundle));

        assertThrows(IllegalStateException.class,
                () -> service.reactivate(201L, "admin01", "ADMIN", "reason"));
    }

    // ── cascadeCloseByPlan(方案 B) ─────────────────────────────────

    @Test
    void cascadeCloseByPlan_closesActiveBundlesAndSkipsTodoSteps() {
        ActionBundleInstance b1 = ActionBundleInstance.builder()
                .bundleInstanceId(300L).bundleCode("HTN_INTENSIVE")
                .personaKey("li_mother").parentPlanId(999L)
                .status("ACTIVE").sourceWorkflowProposalId("prop-1").build();
        ActionBundleInstance b2 = ActionBundleInstance.builder()
                .bundleInstanceId(301L).bundleCode("DM_INTENSIVE")
                .personaKey("li_mother").parentPlanId(999L)
                .status("PROPOSED").sourceWorkflowProposalId("prop-2").build();
        when(bundleRepo.findByParentPlanIdAndStatusIn(eq(999L), anyCollection()))
                .thenReturn(List.of(b1, b2));
        when(bundleRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // b1 有 2 step: TODO + DONE
        ActionBundleStepInstance b1TodoStep = ActionBundleStepInstance.builder()
                .stepInstanceId(1L).bundleInstanceId(300L).stepCode("S1").status("TODO").build();
        ActionBundleStepInstance b1DoneStep = ActionBundleStepInstance.builder()
                .stepInstanceId(2L).bundleInstanceId(300L).stepCode("S2").status("DONE").build();
        when(stepRepo.findByBundleInstanceIdOrderByStepCodeAsc(300L))
                .thenReturn(List.of(b1TodoStep, b1DoneStep));
        // b2 只有 1 IN_PROGRESS step
        ActionBundleStepInstance b2InProg = ActionBundleStepInstance.builder()
                .stepInstanceId(3L).bundleInstanceId(301L).stepCode("S3").status("IN_PROGRESS").build();
        when(stepRepo.findByBundleInstanceIdOrderByStepCodeAsc(301L)).thenReturn(List.of(b2InProg));
        when(stepRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        int cascadedCount = service.cascadeCloseByPlan(999L, "admin01", "ADMIN");

        assertEquals(2, cascadedCount);

        // 2 个 bundle 都 CANCELLED
        assertEquals("CANCELLED", b1.getStatus());
        assertEquals("CANCELLED", b2.getStatus());

        // b1 TODO → SKIPPED with reason BUNDLE_CASCADE_CLOSE
        assertEquals("SKIPPED", b1TodoStep.getStatus());
        assertEquals("BUNDLE_CASCADE_CLOSE", b1TodoStep.getSkippedReason());
        // b1 DONE 保持不动
        assertEquals("DONE", b1DoneStep.getStatus());
        // b2 IN_PROGRESS → SKIPPED
        assertEquals("SKIPPED", b2InProg.getStatus());

        // idempotency release × 2
        verify(idempotencyService).releaseBundleInstance("li_mother", "prop-1");
        verify(idempotencyService).releaseBundleInstance("li_mother", "prop-2");

        // override_log × 2,reasonCode=PLAN_CASCADE_CLOSE
        verify(overrideLogService, times(2)).record(
                eq("li_mother"), any(), eq(null),
                eq("MANUAL_CLOSE"), eq("admin01"), eq("ADMIN"),
                eq("PLAN_CASCADE_CLOSE"), any(), eq("CANCELLED"));

        // BundleCompleted × 2
        ArgumentCaptor<Object> evCap = ArgumentCaptor.forClass(Object.class);
        verify(publisher, times(2)).publishEvent(evCap.capture());
        assertTrue(evCap.getAllValues().stream().allMatch(e -> e instanceof BundleCompleted));
    }

    @Test
    void cascadeCloseByPlan_withNoActiveBundles_returnsZero() {
        when(bundleRepo.findByParentPlanIdAndStatusIn(eq(888L), anyCollection()))
                .thenReturn(List.of());

        int count = service.cascadeCloseByPlan(888L, "admin01", "ADMIN");

        assertEquals(0, count);
        verify(bundleRepo, never()).save(any());
        verify(overrideLogService, never()).record(any(), any(), any(), any(), any(), any(), any(), any(), any());
    }
}
