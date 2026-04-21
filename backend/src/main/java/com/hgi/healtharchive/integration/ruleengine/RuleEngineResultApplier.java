package com.hgi.healtharchive.integration.ruleengine;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.audit.HealthEventLogService;
import com.hgi.healtharchive.domain.audit.HealthEventType;
import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistory;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistoryRepository;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentRepository;
import com.hgi.healtharchive.domain.pathway.TaskGenerationResult;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.ruleexec.RuleAuditEventService;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyDecision;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyService;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionContextHolder;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class RuleEngineResultApplier {

    private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {};

    private final ObjectMapper objectMapper;
    private final CareGapDefRepository careGapDefRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final HgiScoreRepository hgiScoreRepository;
    private final PathwayEnrollmentRepository pathwayEnrollmentRepository;
    private final PathwayEnrollmentHistoryRepository pathwayEnrollmentHistoryRepository;
    private final ProfileTaskRepository profileTaskRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final BusinessIdempotencyService businessIdempotencyService;
    private final RuleAuditEventService auditEventService;
    private final HealthEventLogService healthEventLogService;
    @Value("${hgi.rule-engine.debug.fail-after-stage:none}")
    private String failAfterStage;

    @Transactional
    public void applyPipelineResult(String personaKey, Map<String, Object> result) {
        JsonNode root = objectMapper.valueToTree(result);
        applyCareGapResult(personaKey, objectMapper.convertValue(root.path("careGap"), Map.class));
        maybeFail("caregap");
        applyPathwayResult(personaKey, objectMapper.convertValue(root.path("pathway"), PathwayAssignmentResult.class));
        maybeFail("pathway");
        applyTaskGenerationResult(personaKey, objectMapper.convertValue(root.path("taskGeneration"), TaskGenerationResult.class));
        maybeFail("tasks");
    }

    @Transactional
    public void applyCareGapResult(String personaKey, Map<String, Object> result) {
        JsonNode node = objectMapper.valueToTree(result);
        List<String> eligibleGapCodes = objectMapper.convertValue(node.path("eligible_gaps"), STRING_LIST);
        if (eligibleGapCodes == null || eligibleGapCodes.isEmpty()) {
            return;
        }

        String patientName = text(node, "name").orElseGet(() ->
                healthProfileRepository.findByPersonaKey(personaKey)
                        .map(profile -> profile.getName() != null ? profile.getName() : personaKey)
                        .orElse(personaKey));
        String teamName = healthProfileRepository.findByPersonaKey(personaKey)
                .map(profile -> profile.getTeamName())
                .orElse(null);

        for (String gapCode : eligibleGapCodes) {
            boolean exists = careGapInstanceRepository
                    .existsByPersonaKeyAndGapCodeAndStatusNotIn(personaKey, gapCode, List.of("CLOSED", "EXEMPT", "WAIVED"));
            if (exists) {
                continue;
            }

            CareGapDef def = careGapDefRepository.findByGapCode(gapCode).orElse(null);
            String gapName = def != null ? def.getGapName() : gapCode;
            LocalDate anchorDate = LocalDate.now();
            CareGapInstance instance = CareGapInstance.builder()
                    .gapCode(gapCode)
                    .gapName(gapName)
                    .personaKey(personaKey)
                    .patientName(patientName)
                    .dueDate(computeDueDate(def, anchorDate))
                    .anchorDate(anchorDate)
                    .status("DUE")
                    .riskLevel("R2")
                    .teamName(teamName)
                    .sourceTraceId(currentTraceId())
                    .build();
            BusinessIdempotencyDecision decision = businessIdempotencyService
                    .tryReserveGap(personaKey, gapCode, instance.getDueDate());
            if (decision.duplicate()) {
                recordGapEvent("gap_skipped_duplicate", decision.existingSourceTraceId(), personaKey, gapCode,
                        def != null ? def.getDiseaseCategory() : null, decision.existingEntityId(), "SKIPPED_DUPLICATE");
                continue;
            }
            try {
                careGapInstanceRepository.save(instance);
                businessIdempotencyService.markCreated(decision.record(), "CARE_GAP_INSTANCE", instance.getId());
                recordGapEvent("gap_created", currentTraceId(), personaKey, gapCode,
                        def != null ? def.getDiseaseCategory() : null, instance.getId(), "CREATED");
                recordHealthGapOpened(instance, def);
            } catch (RuntimeException ex) {
                businessIdempotencyService.markFailedAfterReserve(decision.record());
                throw ex;
            }
        }
    }

    @Transactional
    public void applyPathwayResult(String personaKey, PathwayAssignmentResult result) {
        Map<String, PathwayEnrollment> existingByCode = pathwayEnrollmentRepository.findByPersonaKey(personaKey).stream()
                .collect(Collectors.toMap(PathwayEnrollment::getPathwayCode, Function.identity(), (left, right) -> left, LinkedHashMap::new));

        Set<String> activeCodes = new LinkedHashSet<>();
        LocalDateTime now = LocalDateTime.now();

        for (PathwayAssignmentResult.EnrollmentInfo info : result.enrollments()) {
            activeCodes.add(info.pathwayCode());
            PathwayEnrollment enrollment = existingByCode.get(info.pathwayCode());
            boolean isNew = enrollment == null;

            if (enrollment == null) {
                enrollment = PathwayEnrollment.builder()
                        .personaKey(personaKey)
                        .pathwayCode(info.pathwayCode())
                        .enrolledAt(now)
                        .lastStageChangeAt(now)
                        .stageChangeCount(0)
                        .build();
            }

            String previousStage = enrollment.getCurrentStageCode();
            String previousStatus = enrollment.getStatus();
            boolean stageChanged = previousStage != null && !previousStage.equals(info.currentStageCode());

            enrollment.setCurrentStageCode(info.currentStageCode());
            enrollment.setStatus(info.status());
            enrollment.setExitReason(null);
            enrollment.setExitedAt(null);
            enrollment.setEntryReasonJson(info.entryReason());
            enrollment.setLastEvaluatedAt(now);
            if (isNew) {
                enrollment.setEnrolledAt(now);
                enrollment.setLastStageChangeAt(now);
            } else if (stageChanged) {
                enrollment.setLastStageChangeAt(now);
                enrollment.setStageChangeCount(enrollment.getStageChangeCount() + 1);
            }

            PathwayEnrollment saved = pathwayEnrollmentRepository.save(enrollment);

            if (isNew || !"ACTIVE".equals(previousStatus)) {
                saveHistory(personaKey, info.pathwayCode(), null, saved.getCurrentStageCode(), previousStatus, "ACTIVE", "INITIAL_ENROLL", info.entryReason());
            } else if (stageChanged) {
                saveHistory(personaKey, info.pathwayCode(), previousStage, saved.getCurrentStageCode(), "ACTIVE", "ACTIVE", "STAGE_ADVANCE", info.entryReason());
            }
        }

        for (PathwayEnrollment existing : existingByCode.values()) {
            if (!"ACTIVE".equals(existing.getStatus())) {
                continue;
            }
            if (activeCodes.contains(existing.getPathwayCode())) {
                continue;
            }
            existing.setStatus("EXITED");
            existing.setExitReason("REMOTE_RESULT_NOT_ACTIVE");
            existing.setExitedAt(now);
            existing.setLastEvaluatedAt(now);
            pathwayEnrollmentRepository.save(existing);
            saveHistory(personaKey, existing.getPathwayCode(), existing.getCurrentStageCode(), null, "ACTIVE", "EXITED", "EXIT", "{\"reason\":\"REMOTE_RESULT_NOT_ACTIVE\"}");
        }
    }

    @Transactional
    public void applyTaskGenerationResult(String personaKey, TaskGenerationResult result) {
        List<ProfileTask> existingTasks = profileTaskRepository
                .findByPersonaKeyAndGenerationSourceNotNullAndCompletedFalseOrderByIdAsc(personaKey);
        Map<String, ProfileTask> existingByKey = new LinkedHashMap<>();
        for (ProfileTask task : existingTasks) {
            existingByKey.putIfAbsent(taskKey(task), task);
        }

        List<ProfileTask> toSave = new ArrayList<>();
        Map<String, BusinessIdempotencyDecision> reserveByTaskKey = new LinkedHashMap<>();
        Set<String> keepKeys = new LinkedHashSet<>();
        int order = 10;

        for (TaskGenerationResult.GeneratedTask generatedTask : result.tasks()) {
            String key = taskKey(personaKey, generatedTask);
            keepKeys.add(key);
            ProfileTask task = existingByKey.getOrDefault(key, new ProfileTask());
            boolean isNew = task.getId() == null;
            LocalDate dueDate = effectiveDueDate(generatedTask);
            String sourceType = sourceTypeForTask(generatedTask);
            String sourceRuleCode = effectiveSourceRuleCode(generatedTask);
            String clinicalContextKey = effectiveClinicalContextKey(generatedTask, sourceRuleCode);
            if (isNew) {
                BusinessIdempotencyDecision decision = businessIdempotencyService.tryReserveTask(
                        personaKey,
                        normalizeTaskType(generatedTask.taskType()),
                        dueDate,
                        sourceType,
                        sourceRuleCode,
                        generatedTask.pathwayCode(),
                        clinicalContextKey,
                        generatedTask.careGapInstanceId(),
                        generatedTask.generationSource(),
                        generatedTask.stageCode());
                if (decision.duplicate()) {
                    recordTaskEvent("task_skipped_duplicate", currentTraceId(), personaKey, generatedTask, task,
                            dueDate, sourceRuleCode, clinicalContextKey, decision.existingEntityId(), "SKIPPED_DUPLICATE");
                    continue;
                }
                reserveByTaskKey.put(key, decision);
            }

            task.setPersonaKey(personaKey);
            task.setTitle(generatedTask.title());
            task.setDescription("Applied from remote trusted-zone rule-engine");
            task.setTaskType(generatedTask.taskType());
            task.setPriority(inferPriority(generatedTask.taskType()));
            task.setActionType(inferActionType(generatedTask.taskType()));
            task.setActionLabel("去完成");
            task.setCompleted(false);
            task.setSourceType("system");
            task.setDueDate(dueDate);
            task.setSourceRuleCode(sourceRuleCode);
            task.setPathwayCode(defaultIfBlank(generatedTask.pathwayCode(), null));
            task.setClinicalContextKey(clinicalContextKey);
            task.setSourceTraceId(currentTraceId());
            task.setStageCode(generatedTask.stageCode());
            task.setGenerationSource(generatedTask.generationSource());
            task.setTriggersRecalc(generatedTask.triggersRecalc());
            task.setDisplayStatus(defaultIfBlank(generatedTask.displayStatus(), "VISIBLE"));
            task.setDisplayBundleCode(generatedTask.displayBundleCode());
            task.setParentTaskId(generatedTask.parentTaskId());
            if (generatedTask.careGapInstanceId() != null) {
                task.setCareGapInstanceId(generatedTask.careGapInstanceId());
            }
            task.setDisplayPriority(order);
            if (task.getTaskSemanticType() == null) {
                task.setTaskSemanticType(normalizeTaskType(generatedTask.taskType()));
            }
            if (dueDate != null) {
                task.setDeadlineTime(dueDate.atTime(23, 59));
            }
            if (isNew) {
                task.setUnlockPoints(0);
                task.setUnlockBenefit("");
            }
            toSave.add(task);
            order += 10;
        }

        Collection<ProfileTask> staleTasks = existingByKey.entrySet().stream()
                .filter(entry -> !keepKeys.contains(entry.getKey()))
                .map(Map.Entry::getValue)
                .toList();
        for (ProfileTask stale : staleTasks) {
            stale.setDisplayStatus("SUPPRESSED");
            stale.setDisplayPriority(999);
            toSave.add(stale);
        }

        if (!toSave.isEmpty()) {
            for (ProfileTask taskToSave : toSave) {
                BusinessIdempotencyDecision decision = reserveByTaskKey.get(taskKey(taskToSave));
                try {
                    ProfileTask savedTask = profileTaskRepository.save(taskToSave);
                    if (decision != null && savedTask.getId() != null) {
                        businessIdempotencyService.markCreated(decision.record(), "PROFILE_TASK", savedTask.getId());
                        recordTaskEvent("task_generated", currentTraceId(), personaKey, null, savedTask,
                                savedTask.getDueDate(), taskSourceRuleCode(savedTask), savedTask.getClinicalContextKey(),
                                savedTask.getId(), "CREATED");
                    }
                } catch (RuntimeException ex) {
                    if (decision != null) {
                        businessIdempotencyService.markFailedAfterReserve(decision.record());
                    }
                    throw ex;
                }
            }
        }
    }

    @Transactional
    public int applyCareGapAutoCloseResult(String personaKey, Map<String, Object> result) {
        JsonNode root = objectMapper.valueToTree(result);
        JsonNode closedNode = root.path("closed");

        // BUG #4 PATCH-RESP-ERR 修复（2026-04-18）：规则引擎 client autoCloseForPersona 实际可能返回
        // Integer 计数（如 {"closed":3}）或 List<Map> 明细（如 {"closed":[{gapCode,closedCondition}]}）。
        // 原代码强制反序列化成 List<Map> 遇 Integer 会抛 Jackson 异常，
        // 导致 PATCH /doctor/tasks/{id} 返 HTTP 400 但 DB 副作用已生效（响应/实际不对称）。
        // 兼容策略：
        //   - Array 按原明细逻辑处理
        //   - Number 直接返回计数（无明细可匹配，记日志）
        //   - 其他（null/缺失）返回 0
        if (!closedNode.isArray()) {
            if (closedNode.isNumber()) {
                log.warn("applyCareGapAutoCloseResult: 'closed' is Number({}), expected List<Map> detail. " +
                        "Rule engine client returned count only. personaKey={}", closedNode.intValue(), personaKey);
                return closedNode.intValue();
            }
            log.debug("applyCareGapAutoCloseResult: 'closed' missing or null, personaKey={}", personaKey);
            return 0;
        }

        List<Map<String, String>> closed = objectMapper.convertValue(
                closedNode, new TypeReference<List<Map<String, String>>>() {});
        int count = 0;
        for (Map<String, String> item : closed) {
            String gapCode = item.get("gapCode");
            String condition = item.get("closedCondition");
            if (gapCode == null || gapCode.isBlank()) {
                continue;
            }

            Optional<CareGapInstance> due = careGapInstanceRepository
                    .findByPersonaKeyAndGapCodeAndStatus(personaKey, gapCode, "DUE")
                    .stream()
                    .findFirst();
            Optional<CareGapInstance> overdue = careGapInstanceRepository
                    .findByPersonaKeyAndGapCodeAndStatus(personaKey, gapCode, "OVERDUE")
                    .stream()
                    .findFirst();
            CareGapInstance instance = due.or(() -> overdue).orElse(null);
            if (instance == null) {
                continue;
            }
            instance.setStatus("CLOSED");
            instance.setClosedConditionKey(condition);
            careGapInstanceRepository.save(instance);
            count++;
        }
        return count;
    }

    /**
     * Apply remote HGI recalc result — write back to local hgi_scores.
     * Returns the new H-score value, or null if the result is empty.
     */
    public Integer applyHgiRecalcResult(String personaKey, Map<String, Object> result) {
        if (result == null || !result.containsKey("hScore")) return null;

        HgiScore score = hgiScoreRepository
            .findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
            .orElseGet(() -> {
                HgiScore s = new HgiScore();
                s.setPersonaKey(personaKey);
                return s;
            });
        Integer oldScore = score.getHScore();

        if (result.get("hScore") != null) score.setHScore(((Number) result.get("hScore")).intValue());
        if (result.get("pScore") != null) score.setPScore(((Number) result.get("pScore")).intValue());
        if (result.get("totalScore") != null) score.setTotalScore(((Number) result.get("totalScore")).intValue());
        if (result.get("scoreLabel") != null) score.setScoreLabel((String) result.get("scoreLabel"));
        if (result.get("dimDiseaseBurden") != null) score.setDimDiseaseBurden(((Number) result.get("dimDiseaseBurden")).intValue());
        if (result.get("dimMedicationAdherence") != null) score.setDimMedicationAdherence(((Number) result.get("dimMedicationAdherence")).intValue());
        if (result.get("dimFollowupCompletion") != null) score.setDimFollowupCompletion(((Number) result.get("dimFollowupCompletion")).intValue());
        if (result.get("layerCode") != null) score.setLayerCode((String) result.get("layerCode"));
        if (result.get("riskLevel") != null) score.setRiskLevel((String) result.get("riskLevel"));
        score.setCalculatedAt(LocalDateTime.now());

        hgiScoreRepository.save(score);
        recordHgiRecalculated(personaKey, score, oldScore);
        return score.getHScore();
    }

    private void saveHistory(
            String personaKey,
            String pathwayCode,
            String fromStage,
            String toStage,
            String fromStatus,
            String toStatus,
            String reason,
            String detailJson) {
        PathwayEnrollmentHistory history = PathwayEnrollmentHistory.builder()
                .personaKey(personaKey)
                .pathwayCode(pathwayCode)
                .fromStageCode(fromStage)
                .toStageCode(toStage)
                .fromStatus(fromStatus)
                .toStatus(toStatus)
                .changeReason(reason)
                .changeDetailJson(detailJson)
                .build();
        pathwayEnrollmentHistoryRepository.save(history);
    }

    private LocalDate computeDueDate(CareGapDef def, LocalDate anchorDate) {
        if (def == null || def.getScheduleJson() == null || def.getScheduleJson().isBlank()) {
            return anchorDate.plusDays(90);
        }
        try {
            JsonNode schedule = objectMapper.readTree(def.getScheduleJson());
            if (schedule.has("interval_days")) {
                return anchorDate.plusDays(schedule.get("interval_days").asInt());
            }
        } catch (Exception ignored) {
            // fallback below
        }
        return anchorDate.plusDays(90);
    }

    private Optional<String> text(JsonNode node, String field) {
        JsonNode child = node.path(field);
        if (child.isMissingNode() || child.isNull() || child.asText().isBlank()) {
            return Optional.empty();
        }
        return Optional.of(child.asText());
    }

    private String taskKey(ProfileTask task) {
        if (hasStableTaskKeyParts(task.getDueDate(), taskSourceType(task), taskSourceRuleCode(task), task.getClinicalContextKey())) {
            return stableTaskKey(task.getPersonaKey(), task.getTaskType(), task.getDueDate(),
                    taskSourceType(task), taskSourceRuleCode(task), task.getClinicalContextKey());
        }
        return task.getTitle() + "|" + task.getTaskType() + "|" + defaultIfBlank(task.getStageCode(), "")
                + "|" + defaultIfBlank(task.getGenerationSource(), "");
    }

    private String taskKey(String personaKey, TaskGenerationResult.GeneratedTask task) {
        LocalDate dueDate = effectiveDueDate(task);
        String sourceType = sourceTypeForTask(task);
        String sourceRuleCode = effectiveSourceRuleCode(task);
        String clinicalContextKey = effectiveClinicalContextKey(task, sourceRuleCode);
        if (hasStableTaskKeyParts(dueDate, sourceType, sourceRuleCode, clinicalContextKey)) {
            return stableTaskKey(personaKey, task.taskType(), dueDate, sourceType, sourceRuleCode, clinicalContextKey);
        }
        return task.title() + "|" + task.taskType() + "|" + defaultIfBlank(task.stageCode(), "")
                + "|" + defaultIfBlank(task.generationSource(), "");
    }

    private boolean hasStableTaskKeyParts(LocalDate dueDate, String sourceType,
                                          String sourceRuleCode, String clinicalContextKey) {
        return dueDate != null
                && sourceType != null && !sourceType.isBlank()
                && sourceRuleCode != null && !sourceRuleCode.isBlank()
                && clinicalContextKey != null && !clinicalContextKey.isBlank();
    }

    private String stableTaskKey(String personaKey, String taskType, LocalDate dueDate,
                                 String sourceType, String sourceRuleCode, String clinicalContextKey) {
        return defaultIfBlank(personaKey, "") + "|" + normalizeTaskType(taskType) + "|due:" + dueDate
                + "|source:" + sourceType + "|rule:" + sourceRuleCode + "|ctx:" + clinicalContextKey;
    }

    private LocalDate effectiveDueDate(TaskGenerationResult.GeneratedTask task) {
        return task.dueDate();
    }

    private String sourceTypeForTask(TaskGenerationResult.GeneratedTask task) {
        String raw = defaultIfBlank(task.generationSource(), "SYSTEM").toUpperCase();
        if (raw.contains("CAREGAP")) {
            return "CAREGAP";
        }
        if (raw.contains("PATHWAY")) {
            return "PATHWAY";
        }
        if (raw.contains("MANUAL")) {
            return "MANUAL";
        }
        return "SYSTEM";
    }

    private String taskSourceType(ProfileTask task) {
        String generationSource = defaultIfBlank(task.getGenerationSource(), "").toUpperCase();
        if (generationSource.contains("CAREGAP")) {
            return "CAREGAP";
        }
        if (generationSource.contains("PATHWAY")) {
            return "PATHWAY";
        }
        if (generationSource.contains("MANUAL")) {
            return "MANUAL";
        }
        return defaultIfBlank(task.getSourceType(), "SYSTEM").toUpperCase();
    }

    private String effectiveSourceRuleCode(TaskGenerationResult.GeneratedTask task) {
        if (task.sourceRuleCode() != null && !task.sourceRuleCode().isBlank()) {
            return task.sourceRuleCode();
        }
        if (task.pathwayCode() != null && !task.pathwayCode().isBlank()) {
            return task.pathwayCode();
        }
        return defaultIfBlank(task.generationSource(), null);
    }

    private String taskSourceRuleCode(ProfileTask task) {
        if (task.getSourceRuleCode() != null && !task.getSourceRuleCode().isBlank()) {
            return task.getSourceRuleCode();
        }
        if (task.getPathwayCode() != null && !task.getPathwayCode().isBlank()) {
            return task.getPathwayCode();
        }
        return defaultIfBlank(task.getGenerationSource(), null);
    }

    private String effectiveClinicalContextKey(TaskGenerationResult.GeneratedTask task, String sourceRuleCode) {
        if (task.clinicalContextKey() != null && !task.clinicalContextKey().isBlank()) {
            return task.clinicalContextKey();
        }
        if (task.careGapInstanceId() != null) {
            return careGapInstanceRepository.findById(task.careGapInstanceId())
                    .map(CareGapInstance::getGapCode)
                    .orElse("caregap:" + task.careGapInstanceId());
        }
        if (task.pathwayCode() != null && !task.pathwayCode().isBlank()) {
            return task.pathwayCode();
        }
        return defaultIfBlank(sourceRuleCode, defaultIfBlank(task.stageCode(), null));
    }

    private Long currentTraceId() {
        RuleExecutionContextHolder.ExecutionContext context = RuleExecutionContextHolder.get();
        return context != null ? context.traceId() : null;
    }

    private String currentRuleVersion() {
        RuleExecutionContextHolder.ExecutionContext context = RuleExecutionContextHolder.get();
        return context != null ? context.ruleVersion() : null;
    }

    private void recordGapEvent(String eventType, Long traceId, String personaKey, String gapCode,
                                String diseaseCode, Long entityId, String status) {
        auditEventService.recordBusinessEffect(
                eventType,
                traceId,
                null,
                null,
                personaKey,
                "CARE_GAP_INSTANCE",
                entityId,
                gapCode,
                diseaseCode,
                gapCode,
                null,
                currentRuleVersion(),
                null,
                null,
                status,
                Map.of("gapCode", gapCode)
        );
    }

    private void recordTaskEvent(String eventType, Long traceId, String personaKey,
                                 TaskGenerationResult.GeneratedTask generatedTask, ProfileTask profileTask,
                                 LocalDate dueDate, String sourceRuleCode, String clinicalContextKey,
                                 Long entityId, String status) {
        String pathwayCode = generatedTask != null ? generatedTask.pathwayCode() : profileTask.getPathwayCode();
        String careGapCode = generatedTask != null && generatedTask.careGapInstanceId() != null
                ? careGapInstanceRepository.findById(generatedTask.careGapInstanceId()).map(CareGapInstance::getGapCode).orElse(null)
                : profileTask.getCareGapInstanceId() != null
                    ? careGapInstanceRepository.findById(profileTask.getCareGapInstanceId()).map(CareGapInstance::getGapCode).orElse(null)
                    : null;
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("taskType", generatedTask != null ? generatedTask.taskType() : profileTask.getTaskType());
        detail.put("dueDate", dueDate);
        detail.put("sourceRuleCode", sourceRuleCode);
        auditEventService.recordBusinessEffect(
                eventType,
                traceId,
                null,
                null,
                personaKey,
                "PROFILE_TASK",
                entityId,
                clinicalContextKey,
                inferDiseaseCode(clinicalContextKey, pathwayCode),
                careGapCode,
                pathwayCode,
                currentRuleVersion(),
                null,
                null,
                status,
                detail
        );
    }

    private String inferDiseaseCode(String clinicalContextKey, String pathwayCode) {
        String source = clinicalContextKey != null ? clinicalContextKey : pathwayCode;
        if (source == null) {
            return null;
        }
        String normalized = source.toUpperCase();
        if (normalized.contains("STROKE")) {
            return "STROKE";
        }
        if (normalized.contains("HTN")) {
            return "HTN";
        }
        if (normalized.contains("DM")) {
            return "T2DM";
        }
        return null;
    }

    private String inferPriority(String taskType) {
        String normalized = normalizeTaskType(taskType);
        if ("FOLLOWUP".equals(normalized) || "LAB".equals(normalized) || "ADHERENCE".equals(normalized)) {
            return "high";
        }
        return "normal";
    }

    private String inferActionType(String taskType) {
        return normalizeTaskType(taskType).toLowerCase();
    }

    private String normalizeTaskType(String taskType) {
        if (taskType == null) {
            return "other";
        }
        return switch (taskType) {
            case "随访" -> "FOLLOWUP";
            case "检验" -> "LAB";
            case "早筛" -> "SCREENING";
            case "评估" -> "ASSESSMENT";
            case "用药依从" -> "ADHERENCE";
            case "预防" -> "EDUCATION";
            case "康复打卡" -> "EXERCISE";
            default -> taskType.toUpperCase();
        };
    }

    private String defaultIfBlank(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private void maybeFail(String stage) {
        if (failAfterStage != null && failAfterStage.equalsIgnoreCase(stage)) {
            throw new IllegalStateException("Forced rule-engine apply failure after stage: " + stage);
        }
    }

    private void recordHealthGapOpened(CareGapInstance instance, CareGapDef def) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("gapId", instance.getId());
        context.put("gapType", instance.getGapCode());
        context.put("personaKey", instance.getPersonaKey());
        context.put("triggerRule", instance.getGapCode());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("status", "OPEN");
        result.put("gapCode", instance.getGapCode());
        healthEventLogService.logAgentEvent(
                instance.getPersonaKey(),
                HealthEventType.CARE_GAP_OPENED,
                "caregap",
                instance.getId() != null ? String.valueOf(instance.getId()) : null,
                "system",
                "care_gap_instance",
                instance.getId() != null ? String.valueOf(instance.getId()) : null,
                "照护缺口已创建",
                context,
                result,
                currentRuleVersion()
        );
    }

    private void recordHgiRecalculated(String personaKey, HgiScore score, Integer oldScore) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("personaKey", personaKey);
        context.put("triggerSource", "RULE_ENGINE");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("oldScore", oldScore);
        result.put("newScore", score.getHScore());
        result.put("delta", oldScore != null && score.getHScore() != null ? score.getHScore() - oldScore : null);
        result.put("layerCode", score.getLayerCode());
        healthEventLogService.logAgentEvent(
                personaKey,
                HealthEventType.HGI_RECALCULATED,
                "hgi",
                score.getId() != null ? String.valueOf(score.getId()) : null,
                "system",
                "hgi_score",
                score.getId() != null ? String.valueOf(score.getId()) : null,
                "HGI 分数已重算",
                context,
                result,
                currentRuleVersion()
        );
    }
}
