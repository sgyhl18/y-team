package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.engine.api.bundle.ActionBundleDefDto;
import com.hgi.engine.api.plan.PersonalActionPlanSnapshotDto;
import com.hgi.engine.api.plan.PlanDecisionDto;
import com.hgi.engine.api.workflow.BundleInstanceSnapshotDto;
import com.hgi.engine.api.workflow.CandidateSignalDto;
import com.hgi.engine.api.workflow.TriggerMapDto;
import com.hgi.engine.bundle.ActionBundleInstantiator;
import com.hgi.engine.bundle.BundleInstanceDraftDto;
import com.hgi.engine.bundle.BundleStepInstanceDraftDto;
import com.hgi.engine.plan.PlanDecisionService;
import com.hgi.engine.workflow.ArbitrationResultDraftDto;
import com.hgi.engine.workflow.BundleProposalDraftDto;
import com.hgi.engine.workflow.WorkflowArbitrator;
import com.hgi.healtharchive.domain.bundle.ActionBundleDef;
import com.hgi.healtharchive.domain.bundle.ActionBundleDefRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepDefRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleTriggerMapRepository;
import com.hgi.healtharchive.domain.bundle.event.BundleActivated;
import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.PlanBundleLink;
import com.hgi.healtharchive.domain.plan.PlanBundleLinkRepository;
import com.hgi.healtharchive.domain.plan.service.PlanLifecycleService;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyDecision;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyRecord;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyService;
import com.hgi.healtharchive.integration.workflow.WorkflowBundleBridge;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class BundleOrchestratorServiceTest {

    @Mock ActionBundleDefRepository defRepo;
    @Mock ActionBundleStepDefRepository stepDefRepo;
    @Mock ActionBundleTriggerMapRepository triggerRepo;
    @Mock ActionBundleInstanceRepository instanceRepo;
    @Mock ActionBundleStepInstanceRepository stepInstanceRepo;
    @Mock PersonalActionPlanRepository planRepo;
    @Mock PlanBundleLinkRepository linkRepo;
    @Mock WorkflowBundleBridge bridge;
    @Mock PlanLifecycleService planLifecycle;
    @Mock BusinessIdempotencyService idempotency;
    @Mock ApplicationEventPublisher publisher;
    @Mock WorkflowArbitrator arbitrator;
    @Mock ActionBundleInstantiator instantiator;
    @Mock PlanDecisionService planDecider;

    BundleOrchestratorService service;

    @BeforeEach
    void setup() {
        service = new BundleOrchestratorService(
                defRepo, stepDefRepo, triggerRepo, instanceRepo, stepInstanceRepo,
                planRepo, linkRepo, bridge, planLifecycle, idempotency, publisher,
                arbitrator, instantiator, planDecider);
    }

    @Test
    void orchestrate_oneSignal_oneProposal_newPlan_oneBundleActivated() {
        String personaKey = "li_mother";
        String executionId = "exec-1";
        String proposalId = "prop-dm-001";
        String bundleCode = "DM_INTENSIVE";
        String planCode = "CHRONIC_DUAL_CONTROL_PLAN";

        // 1. Schema reads: empty trigger maps / existing instances / defs / plans
        when(triggerRepo.findByEnabledTrueOrderByPriorityDesc()).thenReturn(List.of());
        when(instanceRepo.findByPersonaKeyAndStatusIn(eq(personaKey), anyCollection()))
                .thenReturn(List.of());
        when(defRepo.findAll()).thenReturn(List.of());
        when(planRepo.findByPersonaKeyAndStatusIn(eq(personaKey), anyCollection()))
                .thenReturn(List.of());

        // 2. 仲裁输出 1 proposal
        BundleProposalDraftDto proposal = new BundleProposalDraftDto(
                proposalId, bundleCode, 80, List.of("cand-1"), 100L, "EXCLUSIVE");
        ArbitrationResultDraftDto arbResult = new ArbitrationResultDraftDto(
                personaKey, executionId, Instant.now().toString(),
                List.of(), List.of(), List.of(proposal), List.of());
        when(arbitrator.arbitrate(eq(personaKey), any(), any(), any(), eq(executionId)))
                .thenReturn(arbResult);

        // 3. 幂等 reserve 成功(非 duplicate)
        BusinessIdempotencyRecord mockRecord = mock(BusinessIdempotencyRecord.class);
        BusinessIdempotencyDecision reserveDecision = new BusinessIdempotencyDecision(
                false, personaKey + "|" + proposalId, null, null,
                "BUNDLE_INSTANCE", 1, mockRecord);
        when(idempotency.tryReserveBundleInstance(personaKey, proposalId))
                .thenReturn(reserveDecision);

        // 4. Bundle def + step defs
        ActionBundleDef def = ActionBundleDef.builder()
                .bundleCode(bundleCode)
                .bundleName("DM 强化管理")
                .bundleType("INTENSIVE")
                .clinicalDomain("CHRONIC")
                .priorityScore(80)
                .slaDays(30)
                .completionMode("ALL_STEPS")
                .canMergeFlag(false)
                .ownerDomain("DOCTOR")
                .ruleVersion("1.0")
                .enabled(true)
                .targetPlanCode(planCode)
                .build();
        when(defRepo.findById(bundleCode)).thenReturn(Optional.of(def));
        when(stepDefRepo.findByBundleCodeOrderBySequenceNoAsc(bundleCode))
                .thenReturn(List.of());
        ActionBundleDefDto defDto = new ActionBundleDefDto(
                bundleCode, "DM 强化管理", "INTENSIVE", "CHRONIC", 80, 30,
                "ALL_STEPS", false, null, planCode, "DOCTOR", "1.0");
        when(bridge.actionBundleDefToDto(def)).thenReturn(defDto);

        // 5. Instantiate JAR 输出
        BundleInstanceDraftDto instanceDraft = new BundleInstanceDraftDto(
                bundleCode, personaKey, "PROPOSED", 80,
                Instant.now().toString(), null, proposalId, 100L);
        ActionBundleInstantiator.InstantiationResult instResult =
                new ActionBundleInstantiator.InstantiationResult(
                        instanceDraft, List.<BundleStepInstanceDraftDto>of(), List.of());
        when(instantiator.instantiate(eq(proposal), eq(defDto), any(), any(), eq(personaKey), any()))
                .thenReturn(instResult);

        // 6. Bridge 回 Entity + save 分配 id
        ActionBundleInstance entity = ActionBundleInstance.builder()
                .bundleCode(bundleCode).personaKey(personaKey).status("PROPOSED")
                .priorityScore(80).sourceWorkflowProposalId(proposalId)
                .build();
        when(bridge.draftToBundleInstance(instanceDraft)).thenReturn(entity);
        when(instanceRepo.save(any(ActionBundleInstance.class))).thenAnswer(inv -> {
            ActionBundleInstance e = inv.getArgument(0);
            if (e.getBundleInstanceId() == null) e.setBundleInstanceId(777L);
            return e;
        });

        // 7. Plan decision: NEW_PLAN
        PlanDecisionDto planDecision = new PlanDecisionDto(
                "NEW_PLAN", personaKey, null, planCode, "ASSESSMENT", null,
                List.of(), "AUTO_ROUTE", "新建 plan");
        when(planDecider.decide(eq(personaKey), any(), any(), any()))
                .thenReturn(List.of(planDecision));

        // 8. PlanLifecycle 行为
        PersonalActionPlan draftPlan = PersonalActionPlan.builder()
                .planId(500L).personaKey(personaKey).planCode(planCode)
                .status("DRAFT").currentPhase("ASSESSMENT").build();
        PersonalActionPlan activePlan = PersonalActionPlan.builder()
                .planId(500L).personaKey(personaKey).planCode(planCode)
                .status("ACTIVE").currentPhase("ASSESSMENT").build();
        when(planLifecycle.createOrGetDraft(personaKey, planCode, "ASSESSMENT", null))
                .thenReturn(draftPlan);
        when(planLifecycle.activate(500L)).thenReturn(activePlan);

        // 9. attach 阶段读回 instance + 查不到现有 link
        when(instanceRepo.findById(777L)).thenReturn(Optional.of(entity));
        when(linkRepo.findByPlanIdAndBundleInstanceId(500L, 777L)).thenReturn(Optional.empty());

        // ── 执行 ──
        BundleOrchestratorService.OrchestrationResult result = service.orchestrate(
                personaKey, List.of(), executionId);

        // ── 断言 ──
        assertEquals(executionId, result.executionId());
        assertEquals(1, result.activatedBundleInstanceIds().size());
        assertEquals(777L, result.activatedBundleInstanceIds().get(0));
        assertEquals(1, result.planDecisions().size());

        // bundle entity 最终 ACTIVE + parentPlanId=500
        assertEquals("ACTIVE", entity.getStatus());
        assertEquals(500L, entity.getParentPlanId());

        // idempotency markCreated 被调用
        verify(idempotency).markCreated(mockRecord, "ACTION_BUNDLE_INSTANCE", 777L);

        // plan_bundle_link 插入
        ArgumentCaptor<PlanBundleLink> linkCap = ArgumentCaptor.forClass(PlanBundleLink.class);
        verify(linkRepo).save(linkCap.capture());
        assertEquals(500L, linkCap.getValue().getPlanId());
        assertEquals(777L, linkCap.getValue().getBundleInstanceId());
        assertEquals("PRIMARY", linkCap.getValue().getRelationRole());

        // BundleActivated 事件
        ArgumentCaptor<Object> evCap = ArgumentCaptor.forClass(Object.class);
        verify(publisher).publishEvent(evCap.capture());
        assertTrue(evCap.getValue() instanceof BundleActivated,
                "expected BundleActivated but got " + evCap.getValue().getClass().getSimpleName());
        BundleActivated ev = (BundleActivated) evCap.getValue();
        assertEquals(777L, ev.bundleInstanceId());
        assertEquals(500L, ev.planId());
        assertEquals(bundleCode, ev.bundleCode());
    }

    @Test
    void dryRun_runsArbitrationAndPlanDecision_withoutPersistence() {
        String personaKey = "li_mother";
        String bundleCode = "DM_INTENSIVE";
        String planCode = "CHRONIC_DUAL_CONTROL_PLAN";

        when(triggerRepo.findByEnabledTrueOrderByPriorityDesc()).thenReturn(List.of());
        when(instanceRepo.findByPersonaKeyAndStatusIn(eq(personaKey), anyCollection()))
                .thenReturn(List.of());
        when(defRepo.findAll()).thenReturn(List.of());
        when(planRepo.findByPersonaKeyAndStatusIn(eq(personaKey), anyCollection()))
                .thenReturn(List.of());

        BundleProposalDraftDto proposal = new BundleProposalDraftDto(
                "prop-1", bundleCode, 80, List.of("cand"), 100L, "EXCLUSIVE");
        ArbitrationResultDraftDto arb = new ArbitrationResultDraftDto(
                personaKey, "exec-dry", Instant.now().toString(),
                List.of(), List.of(), List.of(proposal), List.of());
        when(arbitrator.arbitrate(anyString(), any(), any(), any(), anyString()))
                .thenReturn(arb);

        when(planDecider.decide(anyString(), any(), any(), any()))
                .thenReturn(List.of(new PlanDecisionDto(
                        "NEW_PLAN", personaKey, null, planCode, "ASSESSMENT", null,
                        List.of(), "AUTO", "dry")));

        BundleOrchestratorService.DryRunResult result = service.dryRun(
                personaKey, List.of(), "exec-dry");

        // 核心断言:dry-run 不碰任何持久化 / 幂等 / 事件
        assertEquals("exec-dry", result.executionId());
        assertEquals(1, result.arbitration().proposals().size());
        assertEquals(1, result.planDecisions().size());
        verify(idempotency, never()).tryReserveBundleInstance(anyString(), anyString());
        verify(instanceRepo, never()).save(any());
        verify(stepInstanceRepo, never()).save(any());
        verify(linkRepo, never()).save(any());
        verify(publisher, never()).publishEvent(any());
        verify(planLifecycle, never()).createOrGetDraft(anyString(), anyString(), any(), any());
    }

    @Test
    void orchestrate_duplicateProposal_skipsPersistAndReusesExisting() {
        String personaKey = "li_mother";
        String proposalId = "prop-hba1c-001";
        String bundleCode = "HBA1C_CHECK_Q3";

        when(triggerRepo.findByEnabledTrueOrderByPriorityDesc()).thenReturn(List.of());
        when(instanceRepo.findByPersonaKeyAndStatusIn(eq(personaKey), anyCollection()))
                .thenReturn(List.of());
        when(defRepo.findAll()).thenReturn(List.of());
        when(planRepo.findByPersonaKeyAndStatusIn(eq(personaKey), anyCollection()))
                .thenReturn(List.of());

        BundleProposalDraftDto proposal = new BundleProposalDraftDto(
                proposalId, bundleCode, 60, List.of("cand-1"), 101L, "EXCLUSIVE");
        ArbitrationResultDraftDto arbResult = new ArbitrationResultDraftDto(
                personaKey, "exec", Instant.now().toString(),
                List.of(), List.of(), List.of(proposal), List.of());
        when(arbitrator.arbitrate(anyString(), any(), any(), any(), anyString()))
                .thenReturn(arbResult);

        // DUPLICATE reserve → 不走 save + markCreated
        BusinessIdempotencyRecord dupRecord = mock(BusinessIdempotencyRecord.class);
        BusinessIdempotencyDecision dupDecision = new BusinessIdempotencyDecision(
                true, personaKey + "|" + proposalId, 888L, null,
                "BUNDLE_INSTANCE", 1, dupRecord);
        when(idempotency.tryReserveBundleInstance(personaKey, proposalId))
                .thenReturn(dupDecision);

        ActionBundleInstance existingEntity = ActionBundleInstance.builder()
                .bundleInstanceId(888L).bundleCode(bundleCode).personaKey(personaKey)
                .status("ACTIVE").sourceWorkflowProposalId(proposalId)
                .build();
        when(instanceRepo.findFirstByPersonaKeyAndSourceWorkflowProposalId(personaKey, proposalId))
                .thenReturn(Optional.of(existingEntity));

        // 无 plan decision → 不 attach
        when(planDecider.decide(anyString(), any(), any(), any())).thenReturn(List.of());

        BundleOrchestratorService.OrchestrationResult result = service.orchestrate(
                personaKey, List.of(), "exec");

        // duplicate 场景下:save 不被调用
        verify(instanceRepo, never()).save(any());
        verify(idempotency, never()).markCreated(any(), anyString(), any());
        // 无 plan decision → activatedBundleInstanceIds 为空
        assertTrue(result.activatedBundleInstanceIds().isEmpty());
    }
}
