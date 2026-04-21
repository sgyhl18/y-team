package com.hgi.healtharchive.domain.orchestration.pathway;

import com.hgi.engine.api.dto.PathwayDefDto;
import com.hgi.engine.api.dto.PathwayEnrollmentDto;
import com.hgi.engine.api.dto.PathwayStageDefDto;
import com.hgi.engine.pathway.PathwayEligibilityEngine;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTask;
import com.hgi.healtharchive.domain.orchestration.OrchestrationContext;
import com.hgi.healtharchive.domain.pathway.*;
import com.hgi.healtharchive.domain.port.PathwayPort;
import com.hgi.healtharchive.domain.task.ProfileTask;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class PathwayAssignmentEngine {

    private final PathwayPort pathwayPort;
    private final PathwayEligibilityEngine jarPathwayEngine;

    @Transactional
    public PathwayAssignmentResult assignPathways(String personaKey, OrchestrationContext ctx) {
        log.info("[PATHWAY] Assigning pathways for {}", personaKey);

        List<PathwayDef> defs = pathwayPort.findActiveDefsOrderByPriority();
        List<PathwayEnrollment> existingEnrollments = pathwayPort.findActiveEnrollmentsByPersona(personaKey);
        Map<String, PathwayEnrollment> existingByCode = new HashMap<>();
        for (PathwayEnrollment e : existingEnrollments) {
            existingByCode.put(e.getPathwayCode(), e);
        }

        Set<String> activeFeatures = ctx.activeFeatureCodes();
        String layerCode = ctx.primaryLayerCode();
        Set<String> activeStratTags = ctx.stratificationTags();

        List<PathwayAssignmentResult.EnrollmentInfo> enrollments = new ArrayList<>();
        int newlyEnrolled = 0;
        int exited = 0;
        String primaryPathway = null;

        for (PathwayDef def : defs) {
            boolean eligible = evaluateEntryCriteria(def, activeFeatures, layerCode, activeStratTags);
            PathwayEnrollment existing = existingByCode.get(def.getPathwayCode());

            if (eligible && existing == null) {
                List<PathwayStageDef> stages = pathwayPort.findStagesByPathwayCode(def.getPathwayCode());
                PathwayStageDef firstStage = stages.stream()
                        .min(Comparator.comparing(PathwayStageDef::getStageOrder))
                        .orElse(null);
                String firstStageCode = firstStage != null ? firstStage.getStageCode() : "ENROLLED";
                String firstStageName = firstStage != null ? firstStage.getStageName() : "已入组";

                PathwayEnrollment enrollment = new PathwayEnrollment();
                enrollment.setPersonaKey(personaKey);
                enrollment.setPathwayCode(def.getPathwayCode());
                enrollment.setCurrentStageCode(firstStageCode);
                enrollment.setEnrolledAt(LocalDateTime.now());
                enrollment.setLastStageChangeAt(LocalDateTime.now());
                enrollment.setStageChangeCount(0);
                enrollment.setStatus("ACTIVE");
                enrollment.setEntryReasonJson("{\"source\":\"ORCHESTRATION\"}");
                pathwayPort.saveEnrollment(enrollment);
                archiveHistory(enrollment, "ENROLLED");
                newlyEnrolled++;

                if (primaryPathway == null) primaryPathway = def.getPathwayCode();
                enrollments.add(new PathwayAssignmentResult.EnrollmentInfo(
                        def.getPathwayCode(), def.getPathwayName(), def.getDiseaseDomain(),
                        firstStageCode, firstStageName, "PLACEHOLDER",
                        def.getPathwayPriority(), "ACTIVE", "NEW_ENROLLMENT"));
            } else if (eligible && existing != null) {
                if (primaryPathway == null) primaryPathway = def.getPathwayCode();
                PathwayStageDef currentStage = pathwayPort.findStagesByPathwayCode(def.getPathwayCode()).stream()
                        .filter(s -> s.getStageCode().equals(existing.getCurrentStageCode()))
                        .findFirst().orElse(null);
                enrollments.add(new PathwayAssignmentResult.EnrollmentInfo(
                        def.getPathwayCode(), def.getPathwayName(), def.getDiseaseDomain(),
                        existing.getCurrentStageCode(),
                        currentStage != null ? currentStage.getStageName() : existing.getCurrentStageCode(),
                        currentStage != null ? currentStage.getTransitionMode() : "PLACEHOLDER",
                        def.getPathwayPriority(), "ACTIVE", "ALREADY_ENROLLED"));
            } else if (!eligible && existing != null) {
                existing.setStatus("EXITED");
                existing.setExitReason("CRITERIA_NO_LONGER_MET");
                existing.setExitedAt(LocalDateTime.now());
                pathwayPort.saveEnrollment(existing);
                archiveHistory(existing, "EXITED");
                exited++;
            }
        }

        final String effectivePrimary = primaryPathway;
        List<String> secondaryCodes = enrollments.stream()
                .map(PathwayAssignmentResult.EnrollmentInfo::pathwayCode)
                .filter(c -> !c.equals(effectivePrimary))
                .toList();

        log.info("[PATHWAY] {}: {} enrollments, {} new, {} exited", personaKey, enrollments.size(), newlyEnrolled, exited);

        return new PathwayAssignmentResult(
                personaKey, layerCode, primaryPathway, secondaryCodes,
                enrollments, enrollments.size(), newlyEnrolled, exited, List.of());
    }

    @Transactional
    public StageTransitionResult evaluateStageTransitions(String personaKey) {
        List<PathwayEnrollment> enrollments = pathwayPort.findActiveEnrollmentsByPersona(personaKey);
        List<StageTransitionResult.TransitionDetail> transitions = new ArrayList<>();
        int totalEvaluated = 0;

        for (PathwayEnrollment enrollment : enrollments) {
            totalEvaluated++;
            List<PathwayStageDef> stages = pathwayPort.findStagesByPathwayCode(enrollment.getPathwayCode());
            PathwayStageDef currentStage = stages.stream()
                    .filter(s -> s.getStageCode().equals(enrollment.getCurrentStageCode()))
                    .findFirst().orElse(null);
            if (currentStage == null) continue;

            int currentOrder = currentStage.getStageOrder();
            PathwayStageDef nextStage = stages.stream()
                    .filter(s -> s.getStageOrder() == currentOrder + 1)
                    .findFirst().orElse(null);

            if (nextStage != null && shouldTransition(enrollment, currentStage)) {
                String oldStage = enrollment.getCurrentStageCode();
                enrollment.setCurrentStageCode(nextStage.getStageCode());
                enrollment.setLastStageChangeAt(LocalDateTime.now());
                enrollment.setStageChangeCount(enrollment.getStageChangeCount() + 1);
                enrollment.setLastEvaluatedAt(LocalDateTime.now());
                pathwayPort.saveEnrollment(enrollment);
                archiveHistory(enrollment, "STAGE_TRANSITION");

                transitions.add(new StageTransitionResult.TransitionDetail(
                        enrollment.getPathwayCode(), oldStage, nextStage.getStageCode(),
                        currentStage.getStageName(), nextStage.getStageName(), "STAGE_ADVANCE"));
            }
        }

        return new StageTransitionResult(personaKey, transitions, totalEvaluated, transitions.size());
    }

    @Transactional
    public TaskGenerationResult generateTasks(String personaKey, OrchestrationContext ctx) {
        log.info("[TASK] Generating tasks for {}", personaKey);

        List<PathwayEnrollment> enrollments = pathwayPort.findActiveEnrollmentsByPersona(personaKey);
        List<TaskGenerationResult.GeneratedTask> generated = new ArrayList<>();

        for (PathwayEnrollment enrollment : enrollments) {
            List<PathwayHealthTask> templates = pathwayPort.findTaskTemplatesByPathwayCode(enrollment.getPathwayCode());
            for (PathwayHealthTask template : templates) {
                if (Boolean.TRUE.equals(template.getNoTaskRequired())) continue;
                if (pathwayPort.existsIncompleteTaskForTemplate(personaKey, template.getId())) continue;

                ProfileTask task = new ProfileTask();
                task.setPersonaKey(personaKey);
                task.setTitle(template.getTaskName());
                task.setTaskType(template.getTaskType());
                task.setFrequency(template.getFrequency());
                task.setCompleted(false);
                task.setPathwayEnrollmentId(enrollment.getId());
                task.setTaskTemplateId(template.getId());
                task.setStageCode(enrollment.getCurrentStageCode());
                task.setGenerationSource("ORCHESTRATION");
                task.setPathwayCode(enrollment.getPathwayCode());
                task.setSourceType("orchestration");
                ProfileTask saved = pathwayPort.saveProfileTask(task);

                generated.add(new TaskGenerationResult.GeneratedTask(
                        saved.getId(), template.getTaskName(), template.getTaskType(),
                        enrollment.getCurrentStageCode(), "ORCHESTRATION",
                        enrollment.getPathwayCode(), null));
            }
        }

        log.info("[TASK] {} tasks generated for {}", generated.size(), personaKey);
        return new TaskGenerationResult(personaKey, generated.size(), 0, 0, generated);
    }

    /**
     * 纯算法已迁移到 hgi-rule-engine-core.jar 的 PathwayEligibilityEngine。
     * 本方法仅做 domain → DTO 适配，调用 JAR 版引擎。
     * 2026-04-19：签名加 activeStratTags 支持 v1.0 标签规范的 requires_strat_tag schema。
     */
    private boolean evaluateEntryCriteria(PathwayDef def, Set<String> activeFeatures,
                                          String layerCode, Set<String> activeStratTags) {
        PathwayDefDto defDto = new PathwayDefDto(def.getPathwayCode(), def.getEntryCriteriaJson());
        return jarPathwayEngine.evaluateEntryCriteria(defDto, activeFeatures, layerCode, activeStratTags);
    }

    /**
     * 纯算法已迁移到 hgi-rule-engine-core.jar 的 PathwayEligibilityEngine。
     */
    private boolean shouldTransition(PathwayEnrollment enrollment, PathwayStageDef currentStage) {
        PathwayEnrollmentDto enrollDto = new PathwayEnrollmentDto(enrollment.getLastStageChangeAt());
        PathwayStageDefDto stageDto = new PathwayStageDefDto(
                currentStage.getStageCode(), currentStage.getMaxStageDays());
        return jarPathwayEngine.shouldTransition(enrollDto, stageDto);
    }

    private void archiveHistory(PathwayEnrollment enrollment, String reason) {
        PathwayEnrollmentHistory history = new PathwayEnrollmentHistory();
        history.setPersonaKey(enrollment.getPersonaKey());
        history.setPathwayCode(enrollment.getPathwayCode());
        history.setToStageCode(enrollment.getCurrentStageCode());
        history.setToStatus(enrollment.getStatus());
        history.setChangeReason(reason);
        pathwayPort.saveHistory(history);
    }
}
