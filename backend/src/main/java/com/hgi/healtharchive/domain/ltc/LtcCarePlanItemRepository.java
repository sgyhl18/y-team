package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcCarePlanItemRepository extends JpaRepository<LtcCarePlanItem, Long> {
    List<LtcCarePlanItem> findByPersonaKeyOrderByCategoryAsc(String personaKey);
    List<LtcCarePlanItem> findAllByOrderByPersonaKeyAscCategoryAsc();
    Page<LtcCarePlanItem> findByPersonaKeyOrderByCreatedAtDescCategoryAsc(String personaKey, Pageable pageable);
    Page<LtcCarePlanItem> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
