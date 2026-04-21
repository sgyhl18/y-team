package com.hgi.healtharchive.domain.followup;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DoctorQualityScoreRepository extends JpaRepository<DoctorQualityScore, Long> {
    List<DoctorQualityScore> findByDoctorKeyAndPeriodMonthOrderByDimensionAsc(String doctorKey, String periodMonth);
}
