package com.hgi.healtharchive.domain.disease;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BenefitItemRepository extends JpaRepository<BenefitItem, Long> {
    List<BenefitItem> findByTier(String tier);
    List<BenefitItem> findByCategory(String category);
    Optional<BenefitItem> findByCode(String code);
    List<BenefitItem> findByEnabledTrue();
}
