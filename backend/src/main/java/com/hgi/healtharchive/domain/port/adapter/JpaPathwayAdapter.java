package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.insurance.AudienceTag;
import com.hgi.healtharchive.domain.insurance.AudienceTagRepository;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTask;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTaskRepository;
import com.hgi.healtharchive.domain.pathway.PathwayDef;
import com.hgi.healtharchive.domain.pathway.PathwayDefRepository;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistory;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistoryRepository;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentRepository;
import com.hgi.healtharchive.domain.pathway.PathwayStageDef;
import com.hgi.healtharchive.domain.pathway.PathwayStageDefRepository;
import com.hgi.healtharchive.domain.port.PathwayPort;
import com.hgi.healtharchive.domain.recommendation.ServiceRecommendationRule;
import com.hgi.healtharchive.domain.recommendation.ServiceRecommendationRuleRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class JpaPathwayAdapter implements PathwayPort {

    private final PathwayDefRepository pathwayDefRepo;
    private final PathwayStageDefRepository stageDefRepo;
    private final PathwayEnrollmentRepository enrollmentRepo;
    private final PathwayEnrollmentHistoryRepository historyRepo;
    private final PathwayHealthTaskRepository taskTemplateRepo;
    private final ProfileTaskRepository profileTaskRepo;
    private final ServiceRecommendationRuleRepository ruleRepo;
    private final AudienceTagRepository audienceTagRepo;

    @Override
    public List<PathwayDef> findActiveDefsOrderByPriority() {
        return pathwayDefRepo.findByStatusOrderByPathwayPriorityAsc("ACTIVE");
    }

    @Override
    public List<PathwayStageDef> findStagesByPathwayCode(String pathwayCode) {
        return stageDefRepo.findByPathwayCodeOrderByStageOrderAsc(pathwayCode);
    }

    @Override
    public Optional<PathwayStageDef> findStageByStageCode(String stageCode) {
        return stageDefRepo.findByStageCode(stageCode);
    }

    @Override
    public List<PathwayEnrollment> findEnrollmentsByPersona(String personaKey) {
        return enrollmentRepo.findByPersonaKey(personaKey);
    }

    @Override
    public List<PathwayEnrollment> findActiveEnrollmentsByPersona(String personaKey) {
        return enrollmentRepo.findByPersonaKeyAndStatus(personaKey, "ACTIVE");
    }

    @Override
    public Optional<PathwayEnrollment> findEnrollmentByPersonaAndPathway(String personaKey, String pathwayCode) {
        return enrollmentRepo.findByPersonaKeyAndPathwayCode(personaKey, pathwayCode);
    }

    @Override
    public PathwayEnrollment saveEnrollment(PathwayEnrollment enrollment) {
        return enrollmentRepo.save(enrollment);
    }

    @Override
    public List<PathwayEnrollmentHistory> findHistoryByPersonaAndPathway(String personaKey, String pathwayCode) {
        return historyRepo.findByPersonaKeyAndPathwayCodeOrderByChangedAtDesc(personaKey, pathwayCode);
    }

    @Override
    public List<PathwayEnrollmentHistory> findHistoryByPersona(String personaKey) {
        return historyRepo.findByPersonaKeyOrderByChangedAtDesc(personaKey);
    }

    @Override
    public PathwayEnrollmentHistory saveHistory(PathwayEnrollmentHistory history) {
        return historyRepo.save(history);
    }

    @Override
    public List<PathwayHealthTask> findTaskTemplatesByPathwayCode(String pathwayCode) {
        return taskTemplateRepo.findByPathwayCodeOrderBySortOrderAsc(pathwayCode);
    }

    @Override
    public List<PathwayHealthTask> findTaskTemplatesByApplicablePathwayCode(String applicablePathwayCode) {
        return taskTemplateRepo.findByApplicablePathwayCodeOrderBySortOrderAsc(applicablePathwayCode);
    }

    @Override
    public List<ProfileTask> findActiveGeneratedTasks(String personaKey) {
        return profileTaskRepo.findByPersonaKeyAndGenerationSourceNotNullAndCompletedFalseOrderByIdAsc(personaKey);
    }

    @Override
    public boolean existsIncompleteTaskForTemplate(String personaKey, Long taskTemplateId) {
        return profileTaskRepo.existsByPersonaKeyAndTaskTemplateIdAndCompletedFalse(personaKey, taskTemplateId);
    }

    @Override
    public ProfileTask saveProfileTask(ProfileTask task) {
        return profileTaskRepo.save(task);
    }

    @Override
    public List<ProfileTask> saveAllProfileTasks(List<ProfileTask> tasks) {
        return profileTaskRepo.saveAll(tasks);
    }

    @Override
    public List<ServiceRecommendationRule> findAllRulesOrdered() {
        return ruleRepo.findAllByOrderByTriggerScenarioAscPriorityAsc();
    }

    @Override
    public List<AudienceTag> findAllAudienceTagsOrdered() {
        return audienceTagRepo.findAllByOrderBySortOrderAscLabelAsc();
    }
}
