package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.engine.api.bundle.ActionBundleDefDto;
import com.hgi.engine.api.plan.PersonalActionPlanSnapshotDto;
import com.hgi.engine.api.plan.PlanDecisionDto;
import com.hgi.engine.api.workflow.BundleInstanceSnapshotDto;
import com.hgi.engine.api.workflow.CandidateSignalDto;
import com.hgi.engine.api.workflow.TriggerMapDto;
import com.hgi.engine.bundle.ActionBundleInstantiator;
import com.hgi.engine.plan.PlanDecisionService;
import com.hgi.engine.workflow.ArbitrationResultDraftDto;
import com.hgi.engine.workflow.BundleProposalDraftDto;
import com.hgi.engine.workflow.DecisionDraftDto;
import com.hgi.engine.workflow.WorkflowArbitrator;
import com.hgi.healtharchive.domain.bundle.ActionBundleDef;
import com.hgi.healtharchive.domain.bundle.ActionBundleDefRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepDef;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepDefRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleTriggerMapRepository;
import com.hgi.healtharchive.domain.bundle.event.BundleActivated;
import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.PlanBundleLink;
import com.hgi.healtharchive.domain.plan.PlanBundleLinkRepository;
import com.hgi.healtharchive.domain.plan.service.PlanLifecycleService;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyDecision;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyService;
import com.hgi.healtharchive.integration.workflow.WorkflowBundleBridge;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Plan B S3 · Bundle 编排器。
 *
 * 流程:
 *   1. 读 triggerMaps / bundleDefs / stepDefs / plans / existingInstances → 转 DTO
 *   2. JAR WorkflowArbitrator.arbitrate → ArbitrationResultDraftDto
 *   3. 每个 proposal: reserve idempotency → instantiate → save bundle + steps → markCreated
 *   4. JAR PlanDecisionService.decide → List<PlanDecisionDto>
 *   5. 每个 PlanDecision: NEW_PLAN → createOrGetDraft + activate; ATTACH_TO_EXISTING → 复用
 *   6. 持久化 bundle 挂 plan: parentPlanId + status=ACTIVE + plan_bundle_link + BundleActivated
 *   7. 返回 OrchestrationResult
 */
@Service
public class BundleOrchestratorService {

    private final ActionBundleDefRepository defRepo;
    private final ActionBundleStepDefRepository stepDefRepo;
    private final ActionBundleTriggerMapRepository triggerRepo;
    private final ActionBundleInstanceRepository instanceRepo;
    private final ActionBundleStepInstanceRepository stepInstanceRepo;
    private final PersonalActionPlanRepository planRepo;
    private final PlanBundleLinkRepository linkRepo;
    private final WorkflowBundleBridge bridge;
    private final PlanLifecycleService planLifecycle;
    private final BusinessIdempotencyService idempotency;
    private final ApplicationEventPublisher publisher;

    private final WorkflowArbitrator arbitrator;
    private final ActionBundleInstantiator instantiator;
    private final PlanDecisionService planDecider;

    @Autowired
    public BundleOrchestratorService(ActionBundleDefRepository defRepo,
                                     ActionBundleStepDefRepository stepDefRepo,
                                     ActionBundleTriggerMapRepository triggerRepo,
                                     ActionBundleInstanceRepository instanceRepo,
                                     ActionBundleStepInstanceRepository stepInstanceRepo,
                                     PersonalActionPlanRepository planRepo,
                                     PlanBundleLinkRepository linkRepo,
                                     WorkflowBundleBridge bridge,
                                     PlanLifecycleService planLifecycle,
                                     BusinessIdempotencyService idempotency,
                                     ApplicationEventPublisher publisher) {
        this(defRepo, stepDefRepo, triggerRepo, instanceRepo, stepInstanceRepo,
                planRepo, linkRepo, bridge, planLifecycle, idempotency, publisher,
                new WorkflowArbitrator(), new ActionBundleInstantiator(), new PlanDecisionService());
    }

    // 测试友好构造器:JAR 3 Service 可注入 mock
    BundleOrchestratorService(ActionBundleDefRepository defRepo,
                              ActionBundleStepDefRepository stepDefRepo,
                              ActionBundleTriggerMapRepository triggerRepo,
                              ActionBundleInstanceRepository instanceRepo,
                              ActionBundleStepInstanceRepository stepInstanceRepo,
                              PersonalActionPlanRepository planRepo,
                              PlanBundleLinkRepository linkRepo,
                              WorkflowBundleBridge bridge,
                              PlanLifecycleService planLifecycle,
                              BusinessIdempotencyService idempotency,
                              ApplicationEventPublisher publisher,
                              WorkflowArbitrator arbitrator,
                              ActionBundleInstantiator instantiator,
                              PlanDecisionService planDecider) {
        this.defRepo = defRepo;
        this.stepDefRepo = stepDefRepo;
        this.triggerRepo = triggerRepo;
        this.instanceRepo = instanceRepo;
        this.stepInstanceRepo = stepInstanceRepo;
        this.planRepo = planRepo;
        this.linkRepo = linkRepo;
        this.bridge = bridge;
        this.planLifecycle = planLifecycle;
        this.idempotency = idempotency;
        this.publisher = publisher;
        this.arbitrator = arbitrator;
        this.instantiator = instantiator;
        this.planDecider = planDecider;
    }

    @Transactional
    public OrchestrationResult orchestrate(String personaKey,
                                           List<CandidateSignalDto> signals,
                                           String executionId) {
        // 1. 读 schema + 运行时
        List<TriggerMapDto> triggerMaps = triggerRepo.findByEnabledTrueOrderByPriorityDesc().stream()
                .map(bridge::actionBundleTriggerMapToDto)
                .toList();
        List<ActionBundleInstance> existingEntities = instanceRepo
                .findByPersonaKeyAndStatusIn(personaKey, List.of("PROPOSED", "ACTIVE"));
        List<BundleInstanceSnapshotDto> existingSnapshots = existingEntities.stream()
                .map(bridge::bundleInstanceToSnapshot)
                .toList();

        // 2. 仲裁
        ArbitrationResultDraftDto arb = arbitrator.arbitrate(
                personaKey, signals, triggerMaps, existingSnapshots, executionId);

        // 3. 持久化 bundle instance(幂等 + 竞态兜底)
        Map<String, Long> proposalIdToInstanceId = new HashMap<>();
        for (BundleProposalDraftDto prop : arb.proposals()) {
            Long instanceId = persistBundleInstance(personaKey, prop, existingEntities);
            if (instanceId != null) {
                proposalIdToInstanceId.put(prop.proposalId(), instanceId);
            }
        }

        // 4. SUPPRESSED 决策(Task 12 桩)
        applySuppressDecisions(arb.decisions(), personaKey, existingEntities);

        // 5. Plan 决策
        List<ActionBundleDefDto> defs = defRepo.findAll().stream()
                .map(bridge::actionBundleDefToDto)
                .toList();
        List<PersonalActionPlanSnapshotDto> planSnaps = planRepo
                .findByPersonaKeyAndStatusIn(personaKey, List.of("DRAFT", "ACTIVE")).stream()
                .map(bridge::planToSnapshot)
                .toList();
        List<PlanDecisionDto> planDecisions = planDecider.decide(
                personaKey, arb.proposals(), defs, planSnaps);

        // 6. attach bundles → plans
        Map<String, Long> planCodeToId = resolveAllPlans(planDecisions);
        List<Long> activatedBundleIds = attachProposalsToPlans(
                arb.proposals(), proposalIdToInstanceId, planCodeToId, personaKey);

        return new OrchestrationResult(executionId, arb, planDecisions, activatedBundleIds);
    }

    /** 为每个 proposal 创建 bundle_instance + step_instance;幂等通过 idempotency reserve 保护。 */
    private Long persistBundleInstance(String personaKey, BundleProposalDraftDto prop,
                                       List<ActionBundleInstance> existing) {
        BusinessIdempotencyDecision dec = idempotency
                .tryReserveBundleInstance(personaKey, prop.proposalId());
        if (dec.duplicate()) {
            return instanceRepo
                    .findFirstByPersonaKeyAndSourceWorkflowProposalId(personaKey, prop.proposalId())
                    .map(ActionBundleInstance::getBundleInstanceId)
                    .orElse(null);
        }

        ActionBundleDef def = defRepo.findById(prop.bundleCode())
                .orElseThrow(() -> new IllegalStateException(
                        "Bundle def not found for proposal: " + prop.bundleCode()));
        List<ActionBundleStepDef> stepDefs = stepDefRepo
                .findByBundleCodeOrderBySequenceNoAsc(prop.bundleCode());

        ActionBundleInstantiator.InstantiationResult result = instantiator.instantiate(
                prop,
                bridge.actionBundleDefToDto(def),
                stepDefs.stream().map(bridge::actionBundleStepDefToDto).toList(),
                List.of(),  // existing for merge — S3 不进合并分支
                personaKey,
                Instant.now());

        ActionBundleInstance entity = bridge.draftToBundleInstance(result.bundleInstance());
        try {
            entity = instanceRepo.save(entity);
        } catch (DataIntegrityViolationException race) {
            return instanceRepo
                    .findFirstByPersonaKeyAndSourceWorkflowProposalId(personaKey, prop.proposalId())
                    .map(ActionBundleInstance::getBundleInstanceId)
                    .orElseThrow(() -> race);
        }
        idempotency.markCreated(dec.record(), "ACTION_BUNDLE_INSTANCE", entity.getBundleInstanceId());

        Long persistedId = entity.getBundleInstanceId();
        for (var stepDraft : result.stepInstances()) {
            ActionBundleStepInstance step = bridge.draftToStepInstance(stepDraft, persistedId, null);
            stepInstanceRepo.save(step);
        }
        return persistedId;
    }

    /**
     * Task 12 桩:S3 暂不处理跨 orchestrate 的 domain-level SUPPRESSED 流转。
     * · SUPPRESSED 在 JAR 仲裁层已体现:低优先级 candidate 直接不出 proposal
     * · 已有 ACTIVE existing 被 EXCLUSIVE 新 bundle 覆盖的场景留 S4 实现
     * · bundle 全 step SKIPPED → SUPPRESSED 的路径由 BundleStepService 的 completion check 覆盖
     */
    private void applySuppressDecisions(List<DecisionDraftDto> decisions,
                                        String personaKey,
                                        List<ActionBundleInstance> existing) {
        // no-op (Sprint boundary)
    }

    /** 解析 PlanDecision → Map<planCode, planId>,NEW_PLAN 触发 createOrGetDraft + activate。 */
    private Map<String, Long> resolveAllPlans(List<PlanDecisionDto> planDecisions) {
        Map<String, Long> planCodeToId = new HashMap<>();
        for (PlanDecisionDto pd : planDecisions) {
            if ("NEW_PLAN".equals(pd.decisionType())) {
                PersonalActionPlan draft = planLifecycle.createOrGetDraft(
                        pd.personaKey(), pd.newPlanCode(), pd.newPlanPhase(), null);
                PersonalActionPlan active = "DRAFT".equals(draft.getStatus())
                        ? planLifecycle.activate(draft.getPlanId())
                        : draft;
                planCodeToId.put(active.getPlanCode(), active.getPlanId());
            } else if ("ATTACH_TO_EXISTING".equals(pd.decisionType())) {
                Long targetPlanId = pd.targetPlanId();
                if (targetPlanId != null) {
                    planRepo.findById(targetPlanId).ifPresent(p ->
                            planCodeToId.put(p.getPlanCode(), p.getPlanId()));
                }
            }
            // NO_OP / PHASE_CHANGE: S3 不处理
        }
        return planCodeToId;
    }

    /** 把每个 proposal 挂到其 bundle def 的 targetPlanCode 对应的 plan 上,发 BundleActivated。 */
    private List<Long> attachProposalsToPlans(List<BundleProposalDraftDto> proposals,
                                              Map<String, Long> proposalIdToInstanceId,
                                              Map<String, Long> planCodeToId,
                                              String personaKey) {
        List<Long> activated = new ArrayList<>();
        for (BundleProposalDraftDto prop : proposals) {
            Long instanceId = proposalIdToInstanceId.get(prop.proposalId());
            if (instanceId == null) continue;

            ActionBundleDef def = defRepo.findById(prop.bundleCode()).orElse(null);
            String targetPlanCode = def != null ? def.getTargetPlanCode() : null;
            Long planId = targetPlanCode != null ? planCodeToId.get(targetPlanCode) : null;
            if (planId == null) continue;  // 无对应 plan,跳过挂接

            ActionBundleInstance instance = instanceRepo.findById(instanceId).orElse(null);
            if (instance == null) continue;

            boolean changed = false;
            if (instance.getParentPlanId() == null || !planId.equals(instance.getParentPlanId())) {
                instance.setParentPlanId(planId);
                changed = true;
            }
            if (!"ACTIVE".equals(instance.getStatus())) {
                instance.setStatus("ACTIVE");
                changed = true;
            }
            if (changed) instanceRepo.save(instance);

            // plan_bundle_link 幂等插入:先查后插(不能 catch DIVE,JPA 会把事务
            // 标记为 rollback-only 导致后续所有操作 UnexpectedRollbackException)
            if (linkRepo.findByPlanIdAndBundleInstanceId(planId, instanceId).isEmpty()) {
                linkRepo.save(PlanBundleLink.builder()
                        .planId(planId)
                        .bundleInstanceId(instanceId)
                        .relationRole("PRIMARY")
                        .linkStatus("ACTIVE")
                        .joinReasonCode("INITIAL_ENROLL")
                        .build());
            }

            publisher.publishEvent(new BundleActivated(
                    instanceId, planId, personaKey, prop.bundleCode(), Instant.now()));
            activated.add(instanceId);
        }
        return activated;
    }

    public record OrchestrationResult(
            String executionId,
            ArbitrationResultDraftDto arbitration,
            List<PlanDecisionDto> planDecisions,
            List<Long> activatedBundleInstanceIds) {
    }

    // ── S4 Phase 4 · dry-run(无副作用,仅算法) ──────────────────────────

    /**
     * Dry-run:跑仲裁 + plan 决策,但 <b>不持久化</b>任何 bundle/step/plan。
     * 不调 Idempotency reserve,不发任何事件,不碰 event_log / override_log / plan_change_log。
     * 适合 admin 测试新规则或预览 orchestrate 会产生什么。
     *
     * 读取方的 existing 快照:仍读取当前 ACTIVE/PROPOSED bundle 喂给 arbitrator,
     * 以便正确计算 ATTACH/EXCLUSIVE/MERGE 分支(dry-run 预览应与真实执行一致)。
     */
    @Transactional(readOnly = true)
    public DryRunResult dryRun(String personaKey, List<CandidateSignalDto> signals,
                               String executionId) {
        List<TriggerMapDto> triggerMaps = triggerRepo.findByEnabledTrueOrderByPriorityDesc().stream()
                .map(bridge::actionBundleTriggerMapToDto)
                .toList();
        List<BundleInstanceSnapshotDto> existingSnapshots = instanceRepo
                .findByPersonaKeyAndStatusIn(personaKey, List.of("PROPOSED", "ACTIVE")).stream()
                .map(bridge::bundleInstanceToSnapshot)
                .toList();

        ArbitrationResultDraftDto arb = arbitrator.arbitrate(
                personaKey, signals, triggerMaps, existingSnapshots, executionId);

        List<ActionBundleDefDto> defs = defRepo.findAll().stream()
                .map(bridge::actionBundleDefToDto)
                .toList();
        List<PersonalActionPlanSnapshotDto> planSnaps = planRepo
                .findByPersonaKeyAndStatusIn(personaKey, List.of("DRAFT", "ACTIVE")).stream()
                .map(bridge::planToSnapshot)
                .toList();
        List<PlanDecisionDto> planDecisions = planDecider.decide(
                personaKey, arb.proposals(), defs, planSnaps);

        return new DryRunResult(executionId, arb, planDecisions);
    }

    /** 内部承载 arbitration + plan decisions,供 Controller 层提炼成 DryRunPreviewDto。 */
    public record DryRunResult(
            String executionId,
            ArbitrationResultDraftDto arbitration,
            List<PlanDecisionDto> planDecisions) {
    }
}
