package com.hgi.healtharchive.domain.followup;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface DoctorSettlementRepository extends JpaRepository<DoctorSettlement, Long> {
    List<DoctorSettlement> findByDoctorKeyAndPeriodMonthOrderByCompletedAtDesc(String doctorKey, String periodMonth);
    Optional<DoctorSettlement> findByDoctorKeyAndId(String doctorKey, Long id);
    long countByDoctorKeyAndPeriodMonth(String doctorKey, String periodMonth);

    @Query("""
        select count(s)
        from DoctorSettlement s
        where s.doctorKey = :doctorKey
          and s.periodMonth = :periodMonth
          and s.evidenceGps = true
          and s.evidencePhoto > 0
        """)
    long countEvidenceCompleteByDoctorKeyAndPeriodMonth(String doctorKey, String periodMonth);
}
