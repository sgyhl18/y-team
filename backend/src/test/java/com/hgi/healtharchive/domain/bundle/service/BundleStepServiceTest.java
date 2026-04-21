package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstanceRepository;
import com.hgi.healtharchive.domain.bundle.event.BundleCompleted;
import com.hgi.healtharchive.domain.bundle.event.step.StepCompleted;
import com.hgi.healtharchive.domain.bundle.event.step.StepSkipped;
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
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BundleStepServiceTest {

    @Mock ActionBundleStepInstanceRepository stepRepo;
    @Mock ActionBundleInstanceRepository bundleRepo;
    @Mock ApplicationEventPublisher publisher;

    BundleStepService service;

    @BeforeEach
    void setup() {
        service = new BundleStepService(stepRepo, bundleRepo, publisher);
    }

    // ── Task 14: complete ──────────────────────────────────────────

    @Test
    void complete_whenTodo_movesToDone_publishesStepCompleted() {
        ActionBundleStepInstance step = ActionBundleStepInstance.builder()
                .stepInstanceId(10L).bundleInstanceId(100L)
                .stepCode("HBA1C_ORDER").status("TODO").build();
        ActionBundleStepInstance otherStep = ActionBundleStepInstance.builder()
                .stepInstanceId(11L).bundleInstanceId(100L)
                .stepCode("BP_CHECK").status("TODO").build();
        ActionBundleInstance bundle = ActionBundleInstance.builder()
                .bundleInstanceId(100L).personaKey("li_mother")
                .bundleCode("DM_INTENSIVE").status("ACTIVE")
                .completionProgressPct(0).build();

        when(stepRepo.findById(10L)).thenReturn(Optional.of(step));
        when(stepRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(bundleRepo.findById(100L)).thenReturn(Optional.of(bundle));
        when(stepRepo.findByBundleInstanceIdOrderByStepCodeAsc(100L))
                .thenReturn(List.of(step, otherStep));  // 1 DONE + 1 TODO → 50%
        when(bundleRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ActionBundleStepInstance result = service.complete(10L);

        assertEquals("DONE", result.getStatus());
        assertNotNull(result.getFinishedAt());

        ArgumentCaptor<Object> evCap = ArgumentCaptor.forClass(Object.class);
        verify(publisher).publishEvent(evCap.capture());
        assertTrue(evCap.getValue() instanceof StepCompleted);
        assertEquals(10L, ((StepCompleted) evCap.getValue()).stepInstanceId());
        // bundle 进度 50% 但不 COMPLETED
        assertEquals(50, bundle.getCompletionProgressPct());
        assertEquals("ACTIVE", bundle.getStatus());
    }

    @Test
    void complete_whenAllStepsDone_triggersBundleCompleted() {
        ActionBundleStepInstance lastStep = ActionBundleStepInstance.builder()
                .stepInstanceId(20L).bundleInstanceId(200L)
                .stepCode("BP_CHECK").status("TODO").build();
        ActionBundleStepInstance firstStep = ActionBundleStepInstance.builder()
                .stepInstanceId(21L).bundleInstanceId(200L)
                .stepCode("HBA1C_ORDER").status("DONE").build();
        ActionBundleInstance bundle = ActionBundleInstance.builder()
                .bundleInstanceId(200L).parentPlanId(500L)
                .personaKey("li_mother").bundleCode("DM_INTENSIVE")
                .status("ACTIVE").completionProgressPct(50).build();

        when(stepRepo.findById(20L)).thenReturn(Optional.of(lastStep));
        when(stepRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(bundleRepo.findById(200L)).thenReturn(Optional.of(bundle));
        when(stepRepo.findByBundleInstanceIdOrderByStepCodeAsc(200L))
                .thenReturn(List.of(lastStep, firstStep));  // 都变终态
        when(bundleRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service.complete(20L);

        assertEquals("COMPLETED", bundle.getStatus());
        assertEquals(100, bundle.getCompletionProgressPct());

        ArgumentCaptor<Object> evCap = ArgumentCaptor.forClass(Object.class);
        verify(publisher, times(2)).publishEvent(evCap.capture());
        // 应同时发 StepCompleted + BundleCompleted
        boolean hasBundleCompleted = evCap.getAllValues().stream()
                .anyMatch(e -> e instanceof BundleCompleted
                        && "COMPLETED".equals(((BundleCompleted) e).closeCode()));
        assertTrue(hasBundleCompleted, "expected BundleCompleted event");
    }

    @Test
    void complete_whenAlreadyDone_idempotentNoOp() {
        ActionBundleStepInstance step = ActionBundleStepInstance.builder()
                .stepInstanceId(30L).status("DONE").build();
        when(stepRepo.findById(30L)).thenReturn(Optional.of(step));

        ActionBundleStepInstance r = service.complete(30L);

        assertEquals("DONE", r.getStatus());
        verify(stepRepo, never()).save(any());
        verify(publisher, never()).publishEvent(any());
    }

    @Test
    void complete_whenSkipped_throws() {
        ActionBundleStepInstance step = ActionBundleStepInstance.builder()
                .stepInstanceId(40L).status("SKIPPED").build();
        when(stepRepo.findById(40L)).thenReturn(Optional.of(step));

        assertThrows(IllegalStateException.class, () -> service.complete(40L));
    }

    // ── Task 15: skip ──────────────────────────────────────────────

    @Test
    void skip_whenTodo_movesToSkipped_publishesStepSkipped() {
        ActionBundleStepInstance step = ActionBundleStepInstance.builder()
                .stepInstanceId(50L).bundleInstanceId(300L)
                .stepCode("INSULIN_START").status("TODO").build();
        ActionBundleInstance bundle = ActionBundleInstance.builder()
                .bundleInstanceId(300L).personaKey("li_mother")
                .bundleCode("DM_INTENSIVE").status("ACTIVE")
                .completionProgressPct(0).build();

        when(stepRepo.findById(50L)).thenReturn(Optional.of(step));
        when(stepRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(bundleRepo.findById(300L)).thenReturn(Optional.of(bundle));
        when(stepRepo.findByBundleInstanceIdOrderByStepCodeAsc(300L))
                .thenReturn(List.of(step));  // 单步,直接全终态
        when(bundleRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ActionBundleStepInstance r = service.skip(50L, "患者已停胰岛素");

        assertEquals("SKIPPED", r.getStatus());
        assertEquals("患者已停胰岛素", r.getSkippedReason());
        assertNotNull(r.getSkippedAt());

        ArgumentCaptor<Object> evCap = ArgumentCaptor.forClass(Object.class);
        verify(publisher, times(2)).publishEvent(evCap.capture());
        boolean hasSkipped = evCap.getAllValues().stream().anyMatch(e -> e instanceof StepSkipped
                && "患者已停胰岛素".equals(((StepSkipped) e).skippedReason()));
        assertTrue(hasSkipped);
        // 单步全 SKIPPED → bundle 也 COMPLETED
        assertEquals("COMPLETED", bundle.getStatus());
    }

    @Test
    void skip_whenAlreadySkipped_idempotentNoOp() {
        ActionBundleStepInstance step = ActionBundleStepInstance.builder()
                .stepInstanceId(60L).status("SKIPPED").build();
        when(stepRepo.findById(60L)).thenReturn(Optional.of(step));

        ActionBundleStepInstance r = service.skip(60L, "再试");

        assertEquals("SKIPPED", r.getStatus());
        verify(stepRepo, never()).save(any());
        verify(publisher, never()).publishEvent(any());
    }
}
