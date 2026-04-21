package com.hgi.healtharchive.domain.pathway;

import com.hgi.healtharchive.domain.disease.MilestoneStep;
import com.hgi.healtharchive.domain.disease.MilestoneStepRepository;
import com.hgi.healtharchive.domain.disease.MilestoneTemplate;
import com.hgi.healtharchive.domain.disease.MilestoneTemplateRepository;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineModeProperties;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContext;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class PathwayAdminFacade {

    private final RuleEngineClient ruleEngineClient;
    private final RuleEngineModeProperties properties;
    private final RuleEngineResultApplier resultApplier;
    private final ObjectProvider<LocalEngineBridge> localEngineBridgeProvider;
    private final PathwayDefRepository defRepo;
    private final PathwayStageDefRepository stageDefRepo;
    private final PathwayEnrollmentRepository enrollmentRepo;
    private final ProfileTaskRepository profileTaskRepo;
    private final HealthProfileRepository healthProfileRepo;
    private final MilestoneTemplateRepository milestoneTemplateRepo;
    private final MilestoneStepRepository milestoneStepRepo;
    private final StageTransitionService stageTransitionService;

    public PathwayAssignmentResult assignPathways(String personaKey, RuleEngineRequestContext context) {
        PathwayAssignmentResult result = ruleEngineClient.assignPathway(personaKey, context);
        if (properties.isRemote()) {
            resultApplier.applyPathwayResult(personaKey, result);
        }
        return result;
    }

    public List<PathwayEnrollment> getActiveEnrollments(String personaKey) {
        return localEngineBridge().getActiveEnrollments(personaKey);
    }

    public List<PathwayDef> getDefinitions() {
        return defRepo.findByStatusOrderByPathwayPriorityAsc("ACTIVE");
    }

    public List<PathwayStageDef> getStages(String pathwayCode) {
        return stageDefRepo.findByPathwayCodeOrderByStageOrderAsc(pathwayCode);
    }

    public StageTransitionResult evaluateStages(String personaKey) {
        return stageTransitionService.evaluateTransitions(personaKey);
    }

    public TaskGenerationResult generateTasks(String personaKey, RuleEngineRequestContext context) {
        TaskGenerationResult result = ruleEngineClient.generateTasks(personaKey, context);
        if (properties.isRemote()) {
            resultApplier.applyTaskGenerationResult(personaKey, result);
        }
        return result;
    }

    public List<PathwayEnrollmentHistory> getHistory(String personaKey, String pathwayCode) {
        return localEngineBridge().getPathwayHistory(personaKey, pathwayCode);
    }

    public List<Map<String, Object>> getMilestoneTrackerSummary(String diseaseCode, String status) {
        return enrollmentRepo.findByStatusOrderByEnrolledAtAsc("ACTIVE").stream()
                .map(this::toMilestoneTrackerRecord)
                .filter(Optional::isPresent)
                .map(Optional::get)
                .filter(record -> diseaseCode == null || diseaseCode.isBlank() || diseaseCode.equals(record.get("diseaseCode")))
                .filter(record -> status == null || status.isBlank() || status.equals(record.get("status")))
                .collect(Collectors.toList());
    }

    private Optional<Map<String, Object>> toMilestoneTrackerRecord(PathwayEnrollment enrollment) {
        List<ProfileTask> pathwayTasks = profileTaskRepo.findByPersonaKeyAndSourceTypeOrderByIdAsc(
                enrollment.getPersonaKey(), "pathway");
        String preferredDiseaseCode = pathwayCodeToDisease(enrollment.getPathwayCode());
        String resolvedDiseaseCode = resolveDiseaseCode(preferredDiseaseCode, pathwayTasks);
        if (resolvedDiseaseCode == null) {
            return Optional.empty();
        }

        List<String> completedStepCodes = pathwayTasks.stream()
                .filter(task -> matchesDisease(task.getActionType(), resolvedDiseaseCode))
                .filter(task -> Boolean.TRUE.equals(task.getCompleted()))
                .map(ProfileTask::getActionType)
                .filter(code -> code != null && !code.isBlank())
                .distinct()
                .collect(Collectors.toList());

        List<MilestoneTemplate> templates = milestoneTemplateRepo.findByDiseaseCodeOrderByDisplayOrderAsc(resolvedDiseaseCode);
        if (templates.isEmpty()) {
            return Optional.empty();
        }

        List<MilestoneStep> allSteps = templates.stream()
                .flatMap(template -> milestoneStepRepo.findByMilestoneIdOrderByStepOrderAsc(template.getMilestoneId()).stream())
                .collect(Collectors.toCollection(ArrayList::new));
        if (allSteps.isEmpty()) {
            return Optional.empty();
        }

        MilestoneStep currentStep = allSteps.stream()
                .filter(step -> !completedStepCodes.contains(step.getStepId()))
                .min(Comparator.comparing(MilestoneStep::getDeadlineDays).thenComparing(MilestoneStep::getStepOrder))
                .orElse(null);

        String currentMilestoneId = currentStep != null ? currentStep.getMilestoneId() : null;
        String currentMilestoneName = currentMilestoneId != null
                ? milestoneTemplateRepo.findByMilestoneId(currentMilestoneId).map(MilestoneTemplate::getName).orElse(null)
                : null;
        int deadlineDays = currentStep != null
                ? (int) ChronoUnit.DAYS.between(
                        LocalDate.now(),
                        enrollment.getEnrolledAt().toLocalDate().plusDays(currentStep.getDeadlineDays()))
                : 0;
        String trackerStatus = currentStep == null ? "COMPLETED"
                : deadlineDays < 0 ? "OVERDUE"
                : deadlineDays <= 7 ? "NEAR_DEADLINE"
                : "IN_PROGRESS";

        Map<String, Object> record = new LinkedHashMap<>();
        record.put("id", enrollment.getId());
        record.put("name", healthProfileRepo.findByPersonaKey(enrollment.getPersonaKey()).map(p -> p.getName()).orElse(enrollment.getPersonaKey()));
        record.put("personaKey", enrollment.getPersonaKey());
        record.put("pathwayCode", enrollment.getPathwayCode());
        record.put("diseaseCode", resolvedDiseaseCode);
        record.put("enrolledDate", enrollment.getEnrolledAt().toLocalDate().toString());
        record.put("currentMilestoneId", currentMilestoneId);
        record.put("currentMilestoneName", currentMilestoneName);
        record.put("currentStepId", currentStep != null ? currentStep.getStepId() : null);
        record.put("currentStepName", currentStep != null ? currentStep.getTaskName() : null);
        record.put("deadlineDays", deadlineDays);
        record.put("completedSteps", completedStepCodes);
        record.put("totalSteps", allSteps.size());
        record.put("status", trackerStatus);
        return Optional.of(record);
    }

    private String resolveDiseaseCode(String preferredDiseaseCode, List<ProfileTask> pathwayTasks) {
        boolean hasPreferred = pathwayTasks.stream()
                .map(ProfileTask::getActionType)
                .anyMatch(actionType -> matchesDisease(actionType, preferredDiseaseCode));
        if (hasPreferred && hasMilestoneTemplates(preferredDiseaseCode)) {
            return preferredDiseaseCode;
        }

        return pathwayTasks.stream()
                .map(ProfileTask::getActionType)
                .map(this::stepCodePrefix)
                .filter(prefix -> prefix != null && hasMilestoneTemplates(prefix))
                .findFirst()
                .orElseGet(() -> hasMilestoneTemplates(preferredDiseaseCode) ? preferredDiseaseCode : null);
    }

    private boolean hasMilestoneTemplates(String diseaseCode) {
        return diseaseCode != null && !diseaseCode.isBlank()
                && !milestoneTemplateRepo.findByDiseaseCodeOrderByDisplayOrderAsc(diseaseCode).isEmpty();
    }

    private boolean matchesDisease(String actionType, String diseaseCode) {
        return diseaseCode != null && diseaseCode.equals(stepCodePrefix(actionType));
    }

    private String stepCodePrefix(String actionType) {
        if (actionType == null || !actionType.contains("_S")) {
            return null;
        }
        return actionType.substring(0, actionType.indexOf("_S"));
    }

    private String pathwayCodeToDisease(String pathwayCode) {
        if (pathwayCode == null || pathwayCode.isBlank()) {
            return null;
        }
        return pathwayCode.replace("PW_", "");
    }

    private LocalEngineBridge localEngineBridge() {
        return localEngineBridgeProvider.getObject();
    }
}
