package com.hgi.healtharchive.domain.ruleexec;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Optional;

@Service
public class BusinessIdempotencyService {

    public static final int KEY_VERSION_V1 = 1;
    public static final int KEY_VERSION_V2 = 2;

    private final BusinessIdempotencyRepository repository;
    private final RuleExecutionTraceService traceService;
    @PersistenceContext
    private EntityManager entityManager;

    public BusinessIdempotencyService(BusinessIdempotencyRepository repository,
                                      RuleExecutionTraceService traceService) {
        this.repository = repository;
        this.traceService = traceService;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = DataIntegrityViolationException.class)
    public BusinessIdempotencyDecision tryReserveGap(String personaKey, String gapCode, LocalDate dueDate) {
        String businessKey = personaKey + "|" + gapCode + "|" + dueDate;
        return tryReserve(BusinessIdempotencyDomain.CARE_GAP, businessKey, personaKey,
                RuleExecutionStepCode.CAREGAP, "CARE_GAP_INSTANCE", KEY_VERSION_V1, List.of());
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = DataIntegrityViolationException.class)
    public BusinessIdempotencyDecision tryReserveTask(String personaKey, String taskType, LocalDate dueDate,
                                                      String sourceType, String sourceRuleCode, String pathwayCode,
                                                      String clinicalContextKey, Long sourceGapInstanceId,
                                                      String legacySourceType, String legacyStageCode) {
        String businessKey = personaKey + "|" + taskType
                + "|due:" + safeDate(dueDate)
                + "|source:" + safe(sourceType)
                + "|rule:" + stableRuleKey(sourceRuleCode, pathwayCode)
                + "|ctx:" + safe(clinicalContextKey);
        List<String> legacyKeys = sourceGapInstanceId != null
                ? List.of(personaKey + "|" + taskType + "|gap:" + sourceGapInstanceId)
                : List.of(personaKey + "|" + taskType + "|source:" + safe(legacySourceType) + "|stage:" + safe(legacyStageCode));
        return tryReserve(BusinessIdempotencyDomain.FOLLOWUP_TASK, businessKey, personaKey,
                RuleExecutionStepCode.TASKS, "PROFILE_TASK", KEY_VERSION_V2, legacyKeys);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = DataIntegrityViolationException.class)
    public BusinessIdempotencyDecision tryReserveDispatch(Long gapInstanceId, String assigneeKey,
                                                          String dispatchType, String sourceAction, String targetRef) {
        String businessKey = gapInstanceId + "|" + assigneeKey + "|" + safe(dispatchType) + "|" + safe(sourceAction);
        return tryReserve(BusinessIdempotencyDomain.DISPATCH, businessKey, targetRef,
                RuleExecutionStepCode.TASKS, "FOLLOWUP_TASK", KEY_VERSION_V1, List.of());
    }

    /**
     * Plan B S3 · Bundle 实例幂等 reserve。
     * businessKey = personaKey + "|" + sourceWorkflowProposalId
     * WorkflowArbitrator 对同一 trigger_map 多次执行产出相同 proposalId(算法 deterministic),
     * 因此同 proposal 重复进入 orchestrate 可幂等 skip。
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = DataIntegrityViolationException.class)
    public BusinessIdempotencyDecision tryReserveBundleInstance(String personaKey,
                                                                String sourceWorkflowProposalId) {
        String businessKey = personaKey + "|" + safe(sourceWorkflowProposalId);
        return tryReserve(BusinessIdempotencyDomain.BUNDLE_INSTANCE, businessKey, personaKey,
                RuleExecutionStepCode.WORKFLOW, "ACTION_BUNDLE_INSTANCE", KEY_VERSION_V1, List.of());
    }

    /**
     * Plan B S3 · Plan 幂等 reserve。
     * businessKey = "PLAN|" + personaKey + "|" + planCode
     * 本 Sprint 边界假设:Plan close 后不 release 本 key(同 personaKey+planCode 不允许重开,
     * 下 Sprint 若需重开走管理员手动或引入 RELEASED 枚举)。
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = DataIntegrityViolationException.class)
    public BusinessIdempotencyDecision tryReservePlan(String personaKey, String planCode) {
        String businessKey = "PLAN|" + personaKey + "|" + safe(planCode);
        return tryReserve(BusinessIdempotencyDomain.ACTION_PLAN, businessKey, personaKey,
                RuleExecutionStepCode.WORKFLOW, "PERSONAL_ACTION_PLAN", KEY_VERSION_V1, List.of());
    }

    /**
     * 释放 Plan 幂等锁 · 允许同 personaKey+planCode 下一生命周期重新 reserve。
     *
     * <p>调用场景:{@link com.hgi.healtharchive.domain.plan.service.PlanLifecycleService#close}
     * 关闭 Plan 后同步调用,摘掉 idempotency 门锁。采用物理删除(A1 方案),审计
     * 轨迹由 plan_change_log(change_type=PLAN_CLOSE)承载,不依赖 idempotency 表。
     *
     * <p>幂等:若 record 不存在,no-op(重复 release 不报错)。
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void releasePlan(String personaKey, String planCode) {
        String businessKey = "PLAN|" + personaKey + "|" + safe(planCode);
        repository.findByDomainTypeAndBusinessKeyAndKeyVersion(
                        BusinessIdempotencyDomain.ACTION_PLAN.name(), businessKey, KEY_VERSION_V1)
                .ifPresent(repository::delete);
    }

    /**
     * 释放 Bundle 幂等锁 · 调用场景:Plan cascade close 时 BundleLifecycleService 同步释放。
     * 对称 {@link #releasePlan},采用物理删除,审计由 override_log 承载。
     *
     * <p>businessKey 形如 {@code personaKey + "|" + sourceWorkflowProposalId},
     * 释放后下次 orchestrate 对同 proposal 可重新 reserve 并新建 bundle(不再
     * 复用已 CANCELLED 的老 bundle)。
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void releaseBundleInstance(String personaKey, String sourceWorkflowProposalId) {
        String businessKey = personaKey + "|" + safe(sourceWorkflowProposalId);
        repository.findByDomainTypeAndBusinessKeyAndKeyVersion(
                        BusinessIdempotencyDomain.BUNDLE_INSTANCE.name(), businessKey, KEY_VERSION_V1)
                .ifPresent(repository::delete);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markCreated(BusinessIdempotencyRecord record, String entityType, Long entityId) {
        RuleExecutionContextHolder.ExecutionContext context = RuleExecutionContextHolder.get();
        record.setStatus(BusinessIdempotencyStatus.CREATED.name());
        record.setEntityType(entityType);
        record.setEntityId(entityId);
        if (record.getSourceTraceId() == null && context != null) {
            record.setSourceTraceId(context.traceId());
        }
        if ((record.getSourceRuleVersion() == null || record.getSourceRuleVersion().isBlank()) && context != null) {
            record.setSourceRuleVersion(context.ruleVersion());
        }
        repository.save(record);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markFailedAfterReserve(BusinessIdempotencyRecord record) {
        record.setStatus(BusinessIdempotencyStatus.FAILED_AFTER_RESERVE.name());
        repository.save(record);
    }

    @Transactional(readOnly = true)
    public List<BusinessIdempotencyRecord> find(String targetKey, String domainType, Long sourceTraceId) {
        if (targetKey != null && !targetKey.isBlank() && domainType != null && !domainType.isBlank() && sourceTraceId != null) {
            return repository.findByTargetRefAndDomainTypeAndSourceTraceIdOrderByUpdatedAtDesc(targetKey, domainType, sourceTraceId);
        }
        if (targetKey != null && !targetKey.isBlank() && domainType != null && !domainType.isBlank()) {
            return repository.findByTargetRefAndDomainTypeOrderByUpdatedAtDesc(targetKey, domainType);
        }
        if (targetKey != null && !targetKey.isBlank()) {
            return repository.findByTargetRefOrderByUpdatedAtDesc(targetKey);
        }
        if (sourceTraceId != null) {
            return repository.findBySourceTraceIdOrderByUpdatedAtDesc(sourceTraceId);
        }
        return repository.findAll().stream()
                .sorted((a, b) -> b.getUpdatedAt().compareTo(a.getUpdatedAt()))
                .toList();
    }

    private BusinessIdempotencyDecision tryReserve(BusinessIdempotencyDomain domain, String businessKey,
                                                   String targetRef, RuleExecutionStepCode stepCode, String entityType,
                                                   int keyVersion, List<String> legacyKeys) {
        RuleExecutionContextHolder.ExecutionContext context = RuleExecutionContextHolder.get();
        BusinessIdempotencyRecord existing = findExisting(domain, businessKey, keyVersion, legacyKeys).orElse(null);
        if (existing != null) {
            if (BusinessIdempotencyStatus.FAILED_AFTER_RESERVE.name().equals(existing.getStatus())) {
                existing.setTargetRef(targetRef);
                existing.setBusinessKey(businessKey);
                existing.setKeyVersion(keyVersion);
                if (existing.getSourceTraceId() == null && context != null) {
                    existing.setSourceTraceId(context.traceId());
                }
                if ((existing.getSourceRuleVersion() == null || existing.getSourceRuleVersion().isBlank()) && context != null) {
                    existing.setSourceRuleVersion(context.ruleVersion());
                }
                existing.setStatus(BusinessIdempotencyStatus.RESERVED.name());
                return new BusinessIdempotencyDecision(false, businessKey, null, null, domain.name(), keyVersion, repository.save(existing));
            }
            existing.setStatus(BusinessIdempotencyStatus.SKIPPED_DUPLICATE.name());
            repository.save(existing);
            recordDuplicateStep(stepCode, domain, businessKey, existing.getKeyVersion(), existing.getEntityId(), existing.getSourceTraceId(), entityType);
            return new BusinessIdempotencyDecision(true, businessKey, existing.getEntityId(), existing.getSourceTraceId(),
                    domain.name(), existing.getKeyVersion(), existing);
        }
        try {
            BusinessIdempotencyRecord record = new BusinessIdempotencyRecord();
            record.setDomainType(domain.name());
            record.setBusinessKey(businessKey);
            record.setKeyVersion(keyVersion);
            record.setTargetRef(targetRef);
            record.setSourceTraceId(context != null ? context.traceId() : null);
            record.setSourceRuleVersion(context != null ? context.ruleVersion() : null);
            record.setStatus(BusinessIdempotencyStatus.RESERVED.name());
            return new BusinessIdempotencyDecision(false, businessKey, null, null, domain.name(), keyVersion, repository.saveAndFlush(record));
        } catch (DataIntegrityViolationException ex) {
            entityManager.clear();
            BusinessIdempotencyRecord raced = repository.findByDomainTypeAndBusinessKeyAndKeyVersion(domain.name(), businessKey, keyVersion)
                    .orElseThrow(() -> ex);
            if (BusinessIdempotencyStatus.FAILED_AFTER_RESERVE.name().equals(raced.getStatus())) {
                raced.setTargetRef(targetRef);
                if (raced.getSourceTraceId() == null && context != null) {
                    raced.setSourceTraceId(context.traceId());
                }
                if ((raced.getSourceRuleVersion() == null || raced.getSourceRuleVersion().isBlank()) && context != null) {
                    raced.setSourceRuleVersion(context.ruleVersion());
                }
                raced.setStatus(BusinessIdempotencyStatus.RESERVED.name());
                return new BusinessIdempotencyDecision(false, businessKey, null, null, domain.name(), keyVersion, repository.save(raced));
            }
            raced.setStatus(BusinessIdempotencyStatus.SKIPPED_DUPLICATE.name());
            repository.save(raced);
            recordDuplicateStep(stepCode, domain, businessKey, keyVersion, raced.getEntityId(), raced.getSourceTraceId(), entityType);
            return new BusinessIdempotencyDecision(true, businessKey, raced.getEntityId(), raced.getSourceTraceId(),
                    domain.name(), raced.getKeyVersion(), raced);
        }
    }

    private Optional<BusinessIdempotencyRecord> findExisting(BusinessIdempotencyDomain domain, String businessKey,
                                                             int keyVersion, List<String> legacyKeys) {
        Optional<BusinessIdempotencyRecord> primary = repository.findByDomainTypeAndBusinessKeyAndKeyVersion(
                domain.name(), businessKey, keyVersion);
        if (primary.isPresent()) {
            return primary;
        }
        for (String legacyKey : legacyKeys) {
            Optional<BusinessIdempotencyRecord> legacy = repository.findByDomainTypeAndBusinessKeyAndKeyVersion(
                    domain.name(), legacyKey, KEY_VERSION_V1);
            if (legacy.isPresent()) {
                return legacy;
            }
        }
        return Optional.empty();
    }

    private void recordDuplicateStep(RuleExecutionStepCode stepCode, BusinessIdempotencyDomain domain,
                                     String businessKey, Integer keyVersion, Long existingEntityId, Long existingSourceTraceId,
                                     String entityType) {
        RuleExecutionContextHolder.ExecutionContext context = RuleExecutionContextHolder.get();
        if (context == null || context.traceId() == null) {
            return;
        }
        var input = new LinkedHashMap<String, Object>();
        input.put("domainType", domain.name());
        input.put("businessKey", businessKey);
        input.put("keyVersion", keyVersion);
        input.put("entityType", entityType);
        var output = new LinkedHashMap<String, Object>();
        output.put("duplicate", true);
        output.put("existingEntityId", existingEntityId);
        output.put("existingSourceTraceId", existingSourceTraceId);
        traceService.stepSkipped(traceContextTraceId(context), stepCode, input, output);
    }

    private Long traceContextTraceId(RuleExecutionContextHolder.ExecutionContext context) {
        return context.traceId();
    }

    private String safe(String value) {
        return value == null || value.isBlank() ? "NONE" : value.trim();
    }

    private String safeDate(LocalDate value) {
        return value == null ? "NONE" : value.toString();
    }

    private String stableRuleKey(String sourceRuleCode, String pathwayCode) {
        if (sourceRuleCode != null && !sourceRuleCode.isBlank()) {
            return sourceRuleCode.trim();
        }
        if (pathwayCode != null && !pathwayCode.isBlank()) {
            return pathwayCode.trim();
        }
        return "NONE";
    }
}
