package com.hgi.healtharchive.domain.med;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MedTeamKpiRepository extends JpaRepository<MedTeamKpi, Long> {
    List<MedTeamKpi> findByPeriodOrderByTeamNameAsc(String period);
    List<MedTeamKpi> findByTeamNameAndPeriod(String teamName, String period);
}
