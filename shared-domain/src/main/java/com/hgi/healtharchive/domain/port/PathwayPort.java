package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.insurance.AudienceTag;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTask;
import com.hgi.healtharchive.domain.pathway.PathwayDef;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistory;
import com.hgi.healtharchive.domain.pathway.PathwayStageDef;
import com.hgi.healtharchive.domain.recommendation.ServiceRecommendationRule;
import com.hgi.healtharchive.domain.task.ProfileTask;

import java.util.List;
import java.util.Optional;

/**
 * Port for Pathway / Task / Recommendation / AudienceTag data access.
 * Adapters must be pure forwarding with no business logic.
 */
public interface PathwayPort {

    List<PathwayDef> findActiveDefsOrderByPriority();

    List<PathwayStageDef> findStagesByPathwayCode(String pathwayCode);

    Optional<PathwayStageDef> findStageByStageCode(String stageCode);

    List<PathwayEnrollment> findEnrollmentsByPersona(String personaKey);

    List<PathwayEnrollment> findActiveEnrollmentsByPersona(String personaKey);

    Optional<PathwayEnrollment> findEnrollmentByPersonaAndPathway(String personaKey, String pathwayCode);

    PathwayEnrollment saveEnrollment(PathwayEnrollment enrollment);

    List<PathwayEnrollmentHistory> findHistoryByPersonaAndPathway(String personaKey, String pathwayCode);

    List<PathwayEnrollmentHistory> findHistoryByPersona(String personaKey);

    PathwayEnrollmentHistory saveHistory(PathwayEnrollmentHistory history);

    List<PathwayHealthTask> findTaskTemplatesByPathwayCode(String pathwayCode);

    List<PathwayHealthTask> findTaskTemplatesByApplicablePathwayCode(String applicablePathwayCode);

    List<ProfileTask> findActiveGeneratedTasks(String personaKey);

    boolean existsIncompleteTaskForTemplate(String personaKey, Long taskTemplateId);

    ProfileTask saveProfileTask(ProfileTask task);

    List<ProfileTask> saveAllProfileTasks(List<ProfileTask> tasks);

    List<ServiceRecommendationRule> findAllRulesOrdered();

    List<AudienceTag> findAllAudienceTagsOrdered();
}
