package com.hgi.healtharchive.domain.hgi;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface HgiScoreRepository extends JpaRepository<HgiScore, Long> {
    Optional<HgiScore> findTopByPersonaKeyOrderByCalculatedAtDesc(String personaKey);
    List<HgiScore> findByPersonaKeyOrderByCalculatedAtDesc(String personaKey);

    /** Count distinct members whose latest HGI total score is below the given value (for peer percentile). */
    @Query("""
        SELECT COUNT(DISTINCT h.personaKey) FROM HgiScore h
        WHERE h.totalScore < :score
          AND h.calculatedAt = (
              SELECT MAX(h2.calculatedAt) FROM HgiScore h2 WHERE h2.personaKey = h.personaKey)
        """)
    long countDistinctPersonasWithLatestScoreLessThan(@Param("score") int score);

    /** Count distinct members that have any HGI score (for total population size). */
    @Query("SELECT COUNT(DISTINCT h.personaKey) FROM HgiScore h")
    long countDistinctPersonas();

    @Query("""
        SELECT COALESCE(AVG(h.totalScore), 0) FROM HgiScore h
        WHERE h.calculatedAt = (
            SELECT MAX(h2.calculatedAt) FROM HgiScore h2 WHERE h2.personaKey = h.personaKey
        )
        """)
    double avgLatestTotalScore();

    @Query("""
        SELECT COUNT(DISTINCT h.personaKey) FROM HgiScore h
        WHERE h.riskLevel IN ('R2', 'R3')
          AND h.calculatedAt = (
              SELECT MAX(h2.calculatedAt) FROM HgiScore h2 WHERE h2.personaKey = h.personaKey
          )
        """)
    long countDistinctKeyPopulation();
}
