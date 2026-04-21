package com.hgi.healtharchive.domain.caregap;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CareGapDefRepository extends JpaRepository<CareGapDef, Long> {
    List<CareGapDef> findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc();
    List<CareGapDef> findByIncludeInDenominatorTrue();
    List<CareGapDef> findByDiseaseCategoryOrderByGapCode(String diseaseCategory);
    Optional<CareGapDef> findByGapCode(String gapCode);
}
