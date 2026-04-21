package com.hgi.healtharchive.domain.riskeval;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface InsuranceRecommendationRepository extends JpaRepository<InsuranceRecommendation, Long> {

    @Query("SELECT r FROM InsuranceRecommendation r WHERE r.personaKey = :personaKey ORDER BY r.pScoreGain DESC")
    List<InsuranceRecommendation> findByPersonaKey(@Param("personaKey") String personaKey);

    @Query("SELECT r FROM InsuranceRecommendation r ORDER BY r.personaKey ASC, r.pScoreGain DESC")
    List<InsuranceRecommendation> findAllOrderByPersonaKeyAndScore();

    void deleteByPersonaKey(String personaKey);
}
