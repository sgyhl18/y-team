package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface HomeVisitRepository extends JpaRepository<HomeVisitRecord, Long> {
    List<HomeVisitRecord> findByCaregiverKeyAndVisitDateOrderByScheduledTimeAsc(String caregiverKey, LocalDate date);
    List<HomeVisitRecord> findByCaregiverKeyAndVisitDateBetweenOrderByVisitDateAscScheduledTimeAsc(
            String caregiverKey, LocalDate from, LocalDate to);
    List<HomeVisitRecord> findByPatientKeyOrderByVisitDateDesc(String patientKey);
    List<HomeVisitRecord> findByPatientKeyAndVisitDateBetween(String patientKey, LocalDate from, LocalDate to);
    long countByCaregiverKeyAndStatusAndVisitDateBetween(String caregiverKey, String status, LocalDate from, LocalDate to);
    long countByCaregiverKeyAndVisitDateBetween(String caregiverKey, LocalDate from, LocalDate to);
    long countByCaregiverKeyAndStatusIn(String caregiverKey, List<String> statuses);
    long countByVisitDateBetween(LocalDate from, LocalDate to);

    @Query("""
        SELECT COUNT(DISTINCT v.id)
        FROM HomeVisitRecord v
        WHERE v.caregiverKey = :caregiverKey
          AND v.visitDate BETWEEN :from AND :to
          AND v.status <> 'completed'
          AND EXISTS (
              SELECT 1
              FROM VisitActionExecution e2
              WHERE e2.visitId = v.id
          )
          AND NOT EXISTS (
              SELECT 1
              FROM VisitActionExecution e
              WHERE e.visitId = v.id
                AND e.status NOT IN ('completed', 'skipped')
          )
        """)
    long countReadyToCompleteVisits(@Param("caregiverKey") String caregiverKey,
                                    @Param("from") LocalDate from,
                                    @Param("to") LocalDate to);
}
