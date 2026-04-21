package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface LtcRiskAssessmentRepository extends JpaRepository<LtcRiskAssessment, Long> {
    Optional<LtcRiskAssessment> findByPersonaKeyAndIsCurrentTrue(String personaKey);
    List<LtcRiskAssessment> findByPersonaKeyOrderByAssessmentVersionDesc(String personaKey);

    @Query("select coalesce(max(a.assessmentVersion), 0) from LtcRiskAssessment a where a.personaKey = :personaKey")
    Integer findMaxVersion(@Param("personaKey") String personaKey);

    @Modifying
    @Query("update LtcRiskAssessment a set a.isCurrent = false where a.personaKey = :personaKey and a.isCurrent = true")
    void markOldVersionsAsNotCurrent(@Param("personaKey") String personaKey);
}

