package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.audit.HealthEventLogService;
import com.hgi.healtharchive.domain.audit.HealthEventType;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyDecision;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyService;
import com.hgi.healtharchive.domain.ruleexec.RuleAuditEventService;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionContextHolder;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineModeProperties;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContext;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminCareGapService {
    // ⚠️ 以下映射由芹芹确认后写死；S22 先作为本地执行引擎配置
    private static final TaskMapping DEFAULT_MAPPING = new TaskMapping(
            "健康管理任务", "请完成当前照护缺口对应的健康管理任务", "黄", "medium",
            "generic_task", "去处理", "FOLLOWUP", "FOLLOWUP",
            null, 1, 5
    );

    private static final Map<String, TaskMapping> TASK_TYPE_MAP = Map.of(
            "WO_FU_HTN", new TaskMapping("高血压随访", "完成血压测量并记录", "红", "high",
                    "blood_pressure", "去测量", "MONITORING", "MONITORING",
                    "FULL_H_RECALC", 2, 10),
            "WO_FU_DM", new TaskMapping("糖尿病随访", "完成血糖检测并记录", "红", "high",
                    "blood_glucose", "去检测", "MONITORING", "MONITORING",
                    "FULL_H_RECALC", 2, 10),
            "WO_FU_COMBINED", new TaskMapping("综合慢病随访", "完成血压和血糖综合检测", "红", "high",
                    "combined_vital", "去检查", "FOLLOWUP", "FOLLOWUP",
                    "FULL_H_RECALC", 3, 15),
            "WO_MED_REVIEW", new TaskMapping("用药方案复查", "请前往签约医生处进行用药方案评估", "黄", "medium",
                    "med_review", "去复查", "MED_REVIEW", "MED_REVIEW",
                    null, 2, 10),
            "WO_LAB_RECALL", new TaskMapping("检验项目催办", "您有待完成的检验项目，请尽快前往检测", "黄", "medium",
                    "lab_recall", "去检验", "SCREENING", "SCREENING",
                    null, 2, 8),
            "WO_EDU", new TaskMapping("健康教育", "请完成本期健康教育课程", "蓝", "low",
                    "health_edu", "去学习", "EDUCATION", "EDUCATION",
                    null, 1, 5),
            "WO_FU_COMBO", new TaskMapping("转诊回转随访", "转诊后需完成回转随访确认", "红", "high",
                    "referral_followup", "去随访", "FOLLOWUP", "FOLLOWUP",
                    null, 2, 10)
    );

    private final CareGapDefRepository defRepo;
    private final CareGapThresholdProfileRepository profileRepo;
    private final CareGapFieldMappingRepository fieldMappingRepo;
    private final CareGapInstanceRepository instanceRepo;
    private final FollowupTaskRepository followupTaskRepo;
    private final ProfileTaskRepository profileTaskRepo;
    private final SystemNotificationService notificationService;
    private final RuleEngineRequestContextFactory contextFactory;
    private final BusinessIdempotencyService businessIdempotencyService;
    private final RuleAuditEventService auditEventService;
    private final HealthEventLogService healthEventLogService;

    public List<CareGapDefDto> getDefs(String diseaseCategory) {
        if (diseaseCategory != null && !diseaseCategory.isBlank()) {
            return defRepo.findByDiseaseCategoryOrderByGapCode(diseaseCategory)
                .stream().map(CareGapDefDto::from).collect(Collectors.toList());
        }
        return defRepo.findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc()
            .stream().map(CareGapDefDto::from).collect(Collectors.toList());
    }

    public CareGapDefDto getDefByCode(String gapCode) {
        return defRepo.findByGapCode(gapCode).map(CareGapDefDto::from)
            .orElseThrow(() -> new RuntimeException("Gap def not found: " + gapCode));
    }

    public CareGapDefDto updateDef(String gapCode, CareGapDefDto dto) {
        CareGapDef def = defRepo.findByGapCode(gapCode)
            .orElseThrow(() -> new RuntimeException("Gap def not found: " + gapCode));
        if (dto.getGapName()               != null) def.setGapName(dto.getGapName());
        if (dto.getEnabled()               != null) def.setEnabled(dto.getEnabled());
        if (dto.getScheduleJson()          != null) def.setScheduleJson(dto.getScheduleJson());
        if (dto.getEligibilityJson()       != null) def.setEligibilityJson(dto.getEligibilityJson());
        if (dto.getCloseConditionsJson()   != null) def.setCloseConditionsJson(dto.getCloseConditionsJson());
        if (dto.getAutoActionsJson()       != null) def.setAutoActionsJson(dto.getAutoActionsJson());
        if (dto.getThresholdProfileCode()  != null) def.setThresholdProfileCode(dto.getThresholdProfileCode());
        if (dto.getGapTier()              != null) def.setGapTier(dto.getGapTier());
        if (dto.getEvidenceMode()         != null) def.setEvidenceMode(dto.getEvidenceMode());
        if (dto.getEvidenceValidityDays() != null) def.setEvidenceValidityDays(dto.getEvidenceValidityDays());
        if (dto.getBundleGroupCode()      != null) def.setBundleGroupCode(dto.getBundleGroupCode());
        if (dto.getTriggerMode()          != null) def.setTriggerMode(dto.getTriggerMode());
        if (dto.getTriggerConditionsJson()!= null) def.setTriggerConditionsJson(dto.getTriggerConditionsJson());
        def.setVersion(def.getVersion() + 1);
        return CareGapDefDto.from(defRepo.save(def));
    }

    public List<CareGapThresholdProfileDto> getProfiles() {
        return profileRepo.findAll().stream().map(CareGapThresholdProfileDto::from).collect(Collectors.toList());
    }

    public List<CareGapFieldMappingDto> getFieldMappings() {
        return fieldMappingRepo.findAll().stream().map(CareGapFieldMappingDto::from).collect(Collectors.toList());
    }

    public List<CareGapInstanceDto> getInstances(String status, String gapCode) {
        return instanceRepo.findAll().stream()
            .filter(i -> status == null || status.isBlank() || status.equalsIgnoreCase(i.getStatus()))
            .filter(i -> gapCode == null || gapCode.isBlank() || gapCode.equalsIgnoreCase(i.getGapCode()))
            .map(CareGapInstanceDto::from)
            .collect(Collectors.toList());
    }

    public CareGapSummaryDto getSummary() {
        List<CareGapInstance> all = instanceRepo.findAll();
        long total    = all.size();
        long due      = all.stream().filter(i -> "DUE".equals(i.getStatus())).count();
        long overdue  = all.stream().filter(i -> "OVERDUE".equals(i.getStatus())).count();
        long closed   = all.stream().filter(i -> "CLOSED".equals(i.getStatus())).count();
        double closeRate = total > 0 ? Math.round(closed * 100.0 / total) : 0;

        LocalDate monthStart = LocalDate.now().withDayOfMonth(1);
        long closedThisMonth = all.stream()
            .filter(i -> "CLOSED".equals(i.getStatus()))
            .filter(i -> i.getUpdatedAt() != null && !i.getUpdatedAt().toLocalDate().isBefore(monthStart))
            .count();

        List<CareGapSummaryDto.ByGapCode> byGapCode = all.stream()
            .collect(Collectors.groupingBy(i -> i.getGapCode() != null ? i.getGapCode() : "UNKNOWN"))
            .entrySet().stream()
            .map(e -> CareGapSummaryDto.ByGapCode.builder()
                .gapCode(e.getKey())
                .gapName(e.getValue().get(0).getGapName())
                .total(e.getValue().size())
                .overdue(e.getValue().stream().filter(i -> "OVERDUE".equals(i.getStatus())).count())
                .closed(e.getValue().stream().filter(i -> "CLOSED".equals(i.getStatus())).count())
                .build())
            .collect(Collectors.toList());

        return CareGapSummaryDto.builder()
            .total(total).due(due).overdue(overdue)
            .closedThisMonth(closedThisMonth).closeRate(closeRate)
            .byGapCode(byGapCode).build();
    }

    @Transactional
    public Map<String, Object> dispatchGapToDoctor(Long instanceId, Map<String, Object> body) {
        CareGapInstance inst = instanceRepo.findById(instanceId)
                .orElseThrow(() -> new RuntimeException("Instance not found: " + instanceId));

        if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
            throw new IllegalStateException("只能派发 DUE/OVERDUE 状态的缺口");
        }

        String doctorKey = (String) body.get("doctorKey");
        if (doctorKey == null || doctorKey.isBlank()) {
            throw new IllegalArgumentException("doctorKey 为必填项");
        }
        BusinessIdempotencyDecision decision = businessIdempotencyService.tryReserveDispatch(
                inst.getId(), doctorKey, "MANUAL_GAP_DISPATCH", "MANUAL_ASSIGN", inst.getPersonaKey());
        if (decision.duplicate()) {
            recordDispatchEvent("dispatch_skipped_duplicate", decision.existingSourceTraceId(), inst, doctorKey,
                    decision.existingEntityId(), "SKIPPED_DUPLICATE", "MANUAL_ASSIGN");
            return duplicateDispatchResponse(instanceId, inst, decision);
        }

        try {
            FollowupTask ft = new FollowupTask();
            ft.setPatientKey(inst.getPersonaKey());
            ft.setDoctorKey(doctorKey);
            ft.setTaskNo("G" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"))
                    + ThreadLocalRandom.current().nextInt(100, 999));
            ft.setTaskType("红");
            ft.setDiseaseName(inst.getGapName());
            ft.setTriggerSource("缺口派发");
            ft.setDueDate(inst.getDueDate() != null ? inst.getDueDate() : LocalDate.now().plusDays(7));
            ft.setStatus("pending");
            ft.setPushToPatient(true);
            ft.setReason("CareGap " + inst.getGapCode() + " " + inst.getStatus());
            ft.setCareGapInstanceId(inst.getId());
            ft.setSourceTraceId(currentTraceId());
            ft = followupTaskRepo.save(ft);

            ProfileTask pt = new ProfileTask();
            pt.setPersonaKey(inst.getPersonaKey());
            pt.setTitle("上传血压数据");
            pt.setDescription("医保管理中心发起血压达标管理，请完成血压测量并上传数据");
            pt.setHgiBoost(2);
            pt.setPriority("high");
            pt.setActionType("blood_pressure");
            pt.setActionLabel("去测量");
            pt.setTaskType("MONITORING");
            pt.setCompleted(false);
            pt.setSourceType("caregap_dispatch");
            pt.setSourceId(ft.getId());
            pt.setDueDate(ft.getDueDate());
            pt.setDoctorKey(doctorKey);
            pt.setCareGapInstanceId(inst.getId());
            pt.setSourceRuleCode(inst.getGapCode());
            pt.setClinicalContextKey(inst.getGapCode());
            pt.setSourceTraceId(currentTraceId());
            pt.setTriggersRecalc("FULL_H_RECALC");
            pt.setTaskSemanticType("MONITORING");
            pt.setDisplayStatus("VISIBLE");
            pt.setDisplayPriority(5);
            pt.setUnlockPoints(10);
            pt = profileTaskRepo.save(pt);

            ft.setPatientTaskId(pt.getId());
            followupTaskRepo.save(ft);
            businessIdempotencyService.markCreated(decision.record(), "FOLLOWUP_TASK", ft.getId());
            recordDispatchEvent("dispatch_created", currentTraceId(), inst, doctorKey, ft.getId(), "CREATED", "MANUAL_ASSIGN");

            return Map.of(
                    "instanceId", instanceId,
                    "followupTaskId", ft.getId(),
                    "profileTaskId", pt.getId(),
                    "gapCode", inst.getGapCode(),
                    "patientKey", inst.getPersonaKey()
            );
        } catch (RuntimeException ex) {
            businessIdempotencyService.markFailedAfterReserve(decision.record());
            throw ex;
        }
    }

    @Transactional
    public Map<String, Object> autoDispatchGapToDoctor(Long instanceId, String doctorKey, String workOrderType) {
        CareGapInstance inst = instanceRepo.findById(instanceId)
                .orElseThrow(() -> new RuntimeException("Instance not found: " + instanceId));

        if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
            return Map.of("skipped", true, "reason", "status=" + inst.getStatus());
        }

        if (followupTaskRepo.findByCareGapInstanceId(inst.getId()).stream()
                .anyMatch(ft -> "pending".equals(ft.getStatus()))) {
            return Map.of("skipped", true, "reason", "已有待办任务");
        }

        TaskMapping mapping = TASK_TYPE_MAP.getOrDefault(workOrderType, DEFAULT_MAPPING);
        BusinessIdempotencyDecision decision = businessIdempotencyService.tryReserveDispatch(
                inst.getId(), doctorKey, mapping.semanticType(), "AUTO_DISPATCH", inst.getPersonaKey());
        if (decision.duplicate()) {
            recordDispatchEvent("dispatch_skipped_duplicate", decision.existingSourceTraceId(), inst, doctorKey,
                    decision.existingEntityId(), "SKIPPED_DUPLICATE", "AUTO_DISPATCH");
            return duplicateDispatchResponse(instanceId, inst, decision);
        }

        try {
            FollowupTask ft = new FollowupTask();
            ft.setPatientKey(inst.getPersonaKey());
            ft.setDoctorKey(doctorKey);
            ft.setTaskNo("G" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"))
                    + ThreadLocalRandom.current().nextInt(100, 999));
            ft.setTaskType(mapping.taskColor());
            ft.setDiseaseName(inst.getGapName());
            ft.setTriggerSource("CareGap自动派发");
            ft.setDueDate(inst.getDueDate() != null ? inst.getDueDate() : LocalDate.now().plusDays(7));
            ft.setStatus("pending");
            ft.setPushToPatient(true);
            ft.setReason("CareGap " + inst.getGapCode() + " " + inst.getStatus());
            ft.setCareGapInstanceId(inst.getId());
            ft.setSourceTraceId(currentTraceId());
            ft = followupTaskRepo.save(ft);

            ProfileTask pt = new ProfileTask();
            pt.setPersonaKey(inst.getPersonaKey());
            pt.setTitle(mapping.taskTitle());
            pt.setDescription(mapping.taskDescription());
            pt.setHgiBoost(mapping.hgiBoost());
            pt.setPriority(mapping.priority());
            pt.setActionType(mapping.actionType());
            pt.setActionLabel(mapping.actionLabel());
            pt.setTaskType(mapping.taskType());
            pt.setCompleted(false);
            pt.setSourceType("caregap_auto");
            pt.setSourceId(ft.getId());
            pt.setDueDate(ft.getDueDate());
            pt.setDoctorKey(doctorKey);
            pt.setCareGapInstanceId(inst.getId());
            pt.setSourceRuleCode(inst.getGapCode());
            pt.setClinicalContextKey(inst.getGapCode());
            pt.setSourceTraceId(currentTraceId());
            pt.setTriggersRecalc(mapping.triggersRecalc());
            pt.setTaskSemanticType(mapping.semanticType());
            pt.setDisplayStatus("VISIBLE");
            pt.setDisplayPriority(5);
            pt.setUnlockPoints(mapping.unlockPoints());
            pt = profileTaskRepo.save(pt);

            ft.setPatientTaskId(pt.getId());
            followupTaskRepo.save(ft);
            businessIdempotencyService.markCreated(decision.record(), "FOLLOWUP_TASK", ft.getId());
            recordDispatchEvent("dispatch_created", currentTraceId(), inst, doctorKey, ft.getId(), "CREATED", "AUTO_DISPATCH");

            return Map.of(
                    "instanceId", instanceId,
                    "followupTaskId", ft.getId(),
                    "profileTaskId", pt.getId(),
                    "gapCode", inst.getGapCode(),
                    "workOrderType", workOrderType
            );
        } catch (RuntimeException ex) {
            businessIdempotencyService.markFailedAfterReserve(decision.record());
            throw ex;
        }
    }

    private Map<String, Object> duplicateDispatchResponse(Long instanceId, CareGapInstance inst,
                                                          BusinessIdempotencyDecision decision) {
        FollowupTask existing = decision.existingEntityId() != null
                ? followupTaskRepo.findById(decision.existingEntityId()).orElse(null)
                : null;
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("instanceId", instanceId);
        result.put("followupTaskId", existing != null ? existing.getId() : decision.existingEntityId());
        result.put("existingEntityId", decision.existingEntityId());
        result.put("profileTaskId", existing != null ? existing.getPatientTaskId() : null);
        result.put("gapCode", inst.getGapCode());
        result.put("patientKey", inst.getPersonaKey());
        result.put("skipped", true);
        result.put("reason", "SKIPPED_DUPLICATE");
        result.put("existingSourceTraceId", decision.existingSourceTraceId());
        result.put("keyVersion", decision.keyVersion());
        result.put("businessKey", decision.businessKey());
        return result;
    }

    private Long currentTraceId() {
        RuleExecutionContextHolder.ExecutionContext context = RuleExecutionContextHolder.get();
        return context != null ? context.traceId() : null;
    }

    private String currentRuleVersion() {
        RuleExecutionContextHolder.ExecutionContext context = RuleExecutionContextHolder.get();
        return context != null ? context.ruleVersion() : null;
    }

    private void recordDispatchEvent(String eventType, Long traceId, CareGapInstance inst,
                                     String doctorKey, Long entityId, String status, String sourceAction) {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("doctorKey", doctorKey);
        detail.put("sourceAction", sourceAction);
        auditEventService.recordBusinessEffect(
                eventType,
                traceId,
                null,
                null,
                inst.getPersonaKey(),
                "FOLLOWUP_TASK",
                entityId,
                inst.getGapCode(),
                null,
                inst.getGapCode(),
                null,
                currentRuleVersion(),
                null,
                null,
                status,
                detail
        );
    }

    @Transactional
    public CareGapInstanceDto closeInstance(Long id, Map<String, String> body) {
        CareGapInstance inst = instanceRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Instance not found: " + id));

        if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
            throw new IllegalStateException("只能关闭 DUE/OVERDUE 状态的缺口，当前状态：" + inst.getStatus());
        }

        inst.setStatus("CLOSED");
        inst.setClosedConditionKey(body.getOrDefault("conditionKey", "MANUAL_CLOSE"));
        instanceRepo.save(inst);

        String patientName = notificationService.getPatientName(inst.getPersonaKey());
        notificationService.notifyDoctor(inst.getPersonaKey(),
                patientName + "的「" + inst.getGapName() + "」已关闭（" + inst.getClosedConditionKey() + "）");
        recordCareGapClosed(inst, body.getOrDefault("operator", "admin"), inst.getClosedConditionKey());
        return CareGapInstanceDto.from(inst);
    }

    @Transactional
    public CareGapInstanceDto exemptInstance(Long id, Map<String, String> body) {
        CareGapInstance inst = instanceRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Instance not found: " + id));

        if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
            throw new IllegalStateException("只能豁免 DUE/OVERDUE 状态的缺口，当前状态：" + inst.getStatus());
        }

        inst.setStatus("EXEMPT");
        inst.setExemptReason(body.getOrDefault("reason", ""));
        inst.setExemptBy(body.getOrDefault("operator", "admin"));
        instanceRepo.save(inst);
        return CareGapInstanceDto.from(inst);
    }

    @Transactional
    public CareGapInstanceDto waiverInstance(Long id, Map<String, String> body) {
        CareGapInstance inst = instanceRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Instance not found: " + id));

        if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
            throw new IllegalStateException("只能豁免(waiver) DUE/OVERDUE 状态的缺口，当前状态：" + inst.getStatus());
        }

        inst.setStatus("WAIVED");
        inst.setWaiverType(body.getOrDefault("waiverType", "OTHER"));
        inst.setWaiverReason(body.getOrDefault("reason", ""));
        inst.setWaiverBy(body.getOrDefault("operator", "admin"));
        String expiry = body.get("expiryDate");
        if (expiry != null && !expiry.isBlank()) {
            inst.setWaiverExpiryDate(LocalDate.parse(expiry));
        }
        instanceRepo.save(inst);
        return CareGapInstanceDto.from(inst);
    }

    @Transactional
    public CareGapInstanceDto addEvidence(Long id, Map<String, String> body) {
        CareGapInstance inst = instanceRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Instance not found: " + id));

        String newEntry = body.getOrDefault("evidence", "{}").trim();
        String existing = inst.getEvidenceJson();
        if (existing == null || existing.isBlank() || "null".equalsIgnoreCase(existing.trim())) {
            inst.setEvidenceJson("[" + newEntry + "]");
        } else {
            String trimmed = existing.trim();
            if (trimmed.endsWith("]")) {
                inst.setEvidenceJson(trimmed.substring(0, trimmed.length() - 1) + "," + newEntry + "]");
            } else {
                inst.setEvidenceJson("[" + trimmed + "," + newEntry + "]");
            }
        }
        instanceRepo.save(inst);
        return CareGapInstanceDto.from(inst);
    }

    @Transactional
    public int evaluateAllViaRemote(
            RuleEngineClient client,
            RuleEngineModeProperties props,
            RuleEngineResultApplier applier) {
        if (!props.isRemote()) {
            log.warn("evaluateAll requires remote engine mode");
            return 0;
        }

        List<String> personaKeys = instanceRepo.findAll().stream()
                .map(CareGapInstance::getPersonaKey)
                .distinct()
                .toList();

        int evaluated = 0;
        for (String personaKey : personaKeys) {
            try {
                RuleEngineRequestContext ctx = contextFactory.internal("batch-eval-" + personaKey);
                Map<String, Object> result = client.evaluateCareGap(personaKey, ctx);
                applier.applyCareGapResult(personaKey, result);
                evaluated++;
            } catch (Exception e) {
                log.warn("Batch eval failed for {}: {}", personaKey, e.getMessage());
            }
        }
        return evaluated;
    }

    @Transactional
    public int autoCloseEligible() {
        List<CareGapInstance> active = instanceRepo.findByStatus("DUE");
        active.addAll(instanceRepo.findByStatus("OVERDUE"));

        int closed = 0;
        for (CareGapInstance inst : active) {
            boolean hasCompletedTask = followupTaskRepo.findByCareGapInstanceId(inst.getId()).stream()
                    .anyMatch(task -> "completed".equals(task.getStatus()));
            if (!hasCompletedTask) {
                continue;
            }
            inst.setStatus("CLOSED");
            inst.setClosedConditionKey("AUTO_CLOSE_TASK_DONE");
            inst.setUpdatedAt(LocalDateTime.now());
            instanceRepo.save(inst);
            recordCareGapClosed(inst, "system", inst.getClosedConditionKey());
            closed++;
        }
        return closed;
    }

    public int reEvaluatePendingTriggers() {
        log.info("reEvaluatePendingTriggers: no-op in current phase (needs event bus, S24+)");
        return 0;
    }

    private record TaskMapping(String taskTitle, String taskDescription, String taskColor, String priority,
                               String actionType, String actionLabel, String taskType, String semanticType,
                               String triggersRecalc, int hgiBoost, int unlockPoints) {}

    private void recordCareGapClosed(CareGapInstance inst, String actorKey, String conditionKey) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("gapId", inst.getId());
        context.put("gapType", inst.getGapCode());
        context.put("closedBy", actorKey);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("status", "CLOSED");
        result.put("daysOpen", inst.getAnchorDate() != null && inst.getDueDate() != null
                ? java.time.temporal.ChronoUnit.DAYS.between(inst.getAnchorDate(), inst.getDueDate())
                : null);
        result.put("conditionKey", conditionKey);
        healthEventLogService.logAgentEvent(
                inst.getPersonaKey(),
                HealthEventType.CARE_GAP_CLOSED,
                "caregap",
                inst.getId() != null ? String.valueOf(inst.getId()) : null,
                actorKey,
                "care_gap_instance",
                inst.getId() != null ? String.valueOf(inst.getId()) : null,
                "照护缺口已关闭",
                context,
                result,
                currentRuleVersion()
        );
    }
}
