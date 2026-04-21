package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.healtharchive.domain.bundle.OverrideLog;
import com.hgi.healtharchive.domain.bundle.OverrideLogRepository;
import com.hgi.healtharchive.domain.bundle.event.audit.OverrideLogged;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OverrideLogServiceTest {

    @Mock OverrideLogRepository repo;
    @Mock ApplicationEventPublisher publisher;

    @Test
    void record_bundleLevel_persistsAndPublishesEvent() {
        when(repo.save(any(OverrideLog.class))).thenAnswer(inv -> {
            OverrideLog o = inv.getArgument(0);
            o.setOverrideId(42L);
            return o;
        });

        OverrideLogService service = new OverrideLogService(repo, publisher);
        OverrideLog result = service.record(
                "li_mother", 100L, null,
                "MANUAL_CLOSE", "doc_main", "DOCTOR",
                null, "医生手动结案",
                "COMPLETED");

        assertEquals(42L, result.getOverrideId());
        assertEquals("MANUAL_CLOSE", result.getOverrideType());
        assertEquals("COMPLETED", result.getTargetStatusAfter());

        ArgumentCaptor<OverrideLogged> ev = ArgumentCaptor.forClass(OverrideLogged.class);
        verify(publisher).publishEvent(ev.capture());
        assertEquals(42L, ev.getValue().overrideLogId());
        assertEquals("MANUAL_CLOSE", ev.getValue().actionType());
        assertEquals("BUNDLE_INSTANCE", ev.getValue().targetType());
        assertEquals(100L, ev.getValue().targetId());
        assertEquals("li_mother", ev.getValue().personaKey());
    }

    @Test
    void record_stepLevel_targetTypeIsStepInstance() {
        when(repo.save(any(OverrideLog.class))).thenAnswer(inv -> {
            OverrideLog o = inv.getArgument(0);
            o.setOverrideId(77L);
            return o;
        });

        OverrideLogService service = new OverrideLogService(repo, publisher);
        OverrideLog result = service.record(
                "li_mother", 100L, 200L,
                "MANUAL_SKIP", "doc_main", "DOCTOR",
                "PATIENT_REFUSED", "患者拒绝",
                "SKIPPED");

        ArgumentCaptor<OverrideLogged> ev = ArgumentCaptor.forClass(OverrideLogged.class);
        verify(publisher).publishEvent(ev.capture());
        assertEquals("STEP_INSTANCE", ev.getValue().targetType());
        assertEquals(200L, ev.getValue().targetId());
    }
}
