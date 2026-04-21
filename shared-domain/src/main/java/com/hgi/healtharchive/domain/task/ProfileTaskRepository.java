package com.hgi.healtharchive.domain.task;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import java.util.List;
import java.util.Optional;

public interface ProfileTaskRepository
        extends JpaRepository<ProfileTask, Long>, JpaSpecificationExecutor<ProfileTask> {
    List<ProfileTask> findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(String personaKey);
    List<ProfileTask> findByPersonaKeyOrderByPriorityDesc(String personaKey);
    List<ProfileTask> findByPersonaKeyAndSourceTypeOrderByIdAsc(String personaKey, String sourceType);
    long countByCompletedFalse();

    // BF-05: dedup check — is there an incomplete task from the same template?
    boolean existsByPersonaKeyAndTaskTemplateIdAndCompletedFalse(String personaKey, Long taskTemplateId);

    // BF-05: find tasks by persona with generation source
    List<ProfileTask> findByPersonaKeyAndGenerationSourceNotNullOrderByPriorityDesc(String personaKey);
    List<ProfileTask> findByPersonaKeyAndGenerationSourceNotNullAndCompletedFalseOrderByIdAsc(String personaKey);

    // V54: find only VISIBLE tasks for frontend display
    List<ProfileTask> findByPersonaKeyAndDisplayStatusAndCompletedFalseOrderByDisplayPriorityAsc(
            String personaKey, String displayStatus);
    List<ProfileTask> findByCareGapInstanceId(Long careGapInstanceId);
    Optional<ProfileTask> findTopByPersonaKeyAndTaskTypeAndCompletedFalseOrderByIdDesc(String personaKey, String taskType);
}
