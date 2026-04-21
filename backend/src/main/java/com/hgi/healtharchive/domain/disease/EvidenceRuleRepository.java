package com.hgi.healtharchive.domain.disease;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface EvidenceRuleRepository extends JpaRepository<EvidenceRule, Long> {
    List<EvidenceRule> findByDiseaseCode(String diseaseCode);
    Optional<EvidenceRule> findByCode(String code);
    List<EvidenceRule> findByEnabledTrue();
}
