package com.hgi.healtharchive.domain.plan.service;

import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.PlanChangeLog;
import com.hgi.healtharchive.domain.plan.PlanChangeLogRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlanProgressServiceTest {

    @Mock PersonalActionPlanRepository repo;
    @Mock PlanChangeLogRepository changeLogRepo;

    @Test
    void changePhase_whenActive_updatesPhase_andWritesChangeLog() {
        PersonalActionPlan plan = PersonalActionPlan.builder()
                .planId(1L).status("ACTIVE").currentPhase("ASSESSMENT").build();
        when(repo.findById(1L)).thenReturn(Optional.of(plan));
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PlanProgressService service = new PlanProgressService(repo, changeLogRepo);
        PersonalActionPlan result = service.changePhase(1L, "MAINTENANCE", "doc_main", "DOCTOR", "正常进展");

        assertEquals("MAINTENANCE", result.getCurrentPhase());

        ArgumentCaptor<PlanChangeLog> cap = ArgumentCaptor.forClass(PlanChangeLog.class);
        verify(changeLogRepo).save(cap.capture());
        assertEquals("PHASE_CHANGE", cap.getValue().getChangeType());
        assertEquals("doc_main", cap.getValue().getOperatorId());
        assertEquals("DOCTOR", cap.getValue().getOperatorRole());
        assertEquals("正常进展", cap.getValue().getReasonText());
    }

    @Test
    void changePhase_whenDraft_throws() {
        PersonalActionPlan plan = PersonalActionPlan.builder()
                .planId(2L).status("DRAFT").build();
        when(repo.findById(2L)).thenReturn(Optional.of(plan));

        PlanProgressService service = new PlanProgressService(repo, changeLogRepo);
        assertThrows(IllegalStateException.class, () -> service.changePhase(2L, "MAINTENANCE"));
    }

    @Test
    void changePhase_backwardCompat_defaultsOperatorToSystem() {
        PersonalActionPlan plan = PersonalActionPlan.builder()
                .planId(3L).status("ACTIVE").currentPhase("ASSESSMENT").build();
        when(repo.findById(3L)).thenReturn(Optional.of(plan));
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PlanProgressService service = new PlanProgressService(repo, changeLogRepo);
        service.changePhase(3L, "MAINTENANCE");  // 旧签名

        ArgumentCaptor<PlanChangeLog> cap = ArgumentCaptor.forClass(PlanChangeLog.class);
        verify(changeLogRepo).save(cap.capture());
        assertEquals("SYSTEM", cap.getValue().getOperatorId());
        assertEquals("SYSTEM", cap.getValue().getOperatorRole());
    }
}
