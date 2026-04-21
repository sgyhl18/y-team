package com.hgi.healtharchive.integration.workflow;

import com.hgi.engine.api.bundle.ActionBundleDefDto;
import com.hgi.engine.api.bundle.ActionBundleStepDefDto;
import com.hgi.engine.api.plan.CarePlanDefDto;
import com.hgi.engine.api.plan.PersonalActionPlanSnapshotDto;
import com.hgi.engine.api.workflow.BundleInstanceSnapshotDto;
import com.hgi.engine.api.workflow.TriggerMapDto;
import com.hgi.engine.bundle.BundleInstanceDraftDto;
import com.hgi.engine.bundle.BundleStepInstanceDraftDto;
import com.hgi.healtharchive.domain.bundle.*;
import com.hgi.healtharchive.domain.plan.CarePlanDef;
import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;

/**
 * JAR(DTO) ↔ COPY(Entity) 双向映射。
 *
 * 职责:
 *   · toDto():把 JPA Entity 转成 JAR 侧纯 DTO(供 JAR 3 Service 消费)
 *   · draftToEntity():把 JAR Service 产出的 Draft DTO 转回 Entity(供 COPY Service 持久化)
 *
 * 不负责业务规则,只做字段级机械映射。Null-safe 防御性处理。
 */
@Component
public class WorkflowBundleBridge {

    // ──────────────── toDto ────────────────

    public CarePlanDefDto carePlanDefToDto(CarePlanDef e) {
        if (e == null) return null;
        return new CarePlanDefDto(
                e.getPlanCode(), e.getPlanName(), e.getPlanType(),
                e.getClinicalDomain(), e.getReviewCycleDays(),
                Boolean.TRUE.equals(e.getAutoActivationFlag()),
                e.getDefaultOwnerRole(), e.getRuleVersion());
    }

    public ActionBundleDefDto actionBundleDefToDto(ActionBundleDef e) {
        if (e == null) return null;
        return new ActionBundleDefDto(
                e.getBundleCode(), e.getBundleName(), e.getBundleType(),
                e.getClinicalDomain(), e.getPriorityScore(), e.getSlaDays(),
                e.getCompletionMode(),
                Boolean.TRUE.equals(e.getCanMergeFlag()),
                e.getMergeKeyRule(), e.getTargetPlanCode(),
                e.getOwnerDomain(), e.getRuleVersion());
    }

    public ActionBundleStepDefDto actionBundleStepDefToDto(ActionBundleStepDef e) {
        if (e == null) return null;
        return new ActionBundleStepDefDto(
                e.getStepCode(), e.getBundleCode(), e.getSequenceNo(),
                e.getStepName(), e.getStepClass(), e.getStepType(),
                Boolean.TRUE.equals(e.getMandatoryFlag()),
                Boolean.TRUE.equals(e.getSkipAllowedFlag()),
                e.getDueOffsetIso(), e.getOwnerRole(), e.getEscalationRole());
    }

    public TriggerMapDto actionBundleTriggerMapToDto(ActionBundleTriggerMap e) {
        if (e == null) return null;
        return new TriggerMapDto(
                e.getTriggerMapId(), e.getTriggerExpr(), e.getBundleCode(),
                e.getPriority(), e.getDomain(), e.getCoexistPolicy(),
                Boolean.TRUE.equals(e.getAutoCreateFlag()),
                e.getSourceRef());
    }

    public BundleInstanceSnapshotDto bundleInstanceToSnapshot(ActionBundleInstance e) {
        if (e == null) return null;
        Instant createdAt = e.getCreatedAt() != null
                ? e.getCreatedAt().toInstant(ZoneOffset.UTC) : null;
        return new BundleInstanceSnapshotDto(
                e.getBundleInstanceId(), e.getBundleCode(), e.getPersonaKey(),
                e.getParentPlanId(), e.getStatus(), e.getPriorityScore(),
                createdAt,
                null   // sourceTriggerMapId 字段不在 Entity 里;未来如需可扩展 schema + 这里读取
        );
    }

    public PersonalActionPlanSnapshotDto planToSnapshot(PersonalActionPlan e) {
        if (e == null) return null;
        Instant createdAt = e.getCreatedAt() != null
                ? e.getCreatedAt().toInstant(ZoneOffset.UTC) : null;
        return new PersonalActionPlanSnapshotDto(
                e.getPlanId(), e.getPersonaKey(), e.getPlanCode(),
                e.getStatus(), e.getCurrentPhase(),
                e.getPriorityScore(), createdAt);
    }

    // ──────────────── draftToEntity(持久化侧) ────────────────

    public ActionBundleInstance draftToBundleInstance(BundleInstanceDraftDto draft) {
        if (draft == null) return null;
        LocalDateTime createdAt = parseInstant(draft.createdAt());
        LocalDateTime completeDueAt = parseInstant(draft.completeDueAt());
        return ActionBundleInstance.builder()
                .bundleCode(draft.bundleCode())
                .personaKey(draft.personaKey())
                .status(draft.status())
                .priorityScore(draft.priorityScore())
                .completeDueAt(completeDueAt)
                .completionProgressPct(0)
                .sourceWorkflowProposalId(draft.sourceWorkflowProposalId())
                .build();
        // 注:createdAt 由 DB 默认 CURRENT_TIMESTAMP,不在 builder 里赋值
    }

    public ActionBundleStepInstance draftToStepInstance(BundleStepInstanceDraftDto draft,
                                                        Long bundleInstanceId, Long planId) {
        if (draft == null) return null;
        LocalDateTime dueAt = parseInstant(draft.dueAt());
        return ActionBundleStepInstance.builder()
                .bundleInstanceId(bundleInstanceId)
                .planId(planId)
                .stepCode(draft.stepCode())
                .status(draft.status())
                .dueAt(dueAt)
                .build();
    }

    // ──────────────── helpers ────────────────

    private LocalDateTime parseInstant(String iso) {
        if (iso == null || iso.isBlank()) return null;
        try {
            return Instant.parse(iso).atZone(ZoneOffset.UTC).toLocalDateTime();
        } catch (DateTimeParseException ex) {
            return null;
        }
    }
}
