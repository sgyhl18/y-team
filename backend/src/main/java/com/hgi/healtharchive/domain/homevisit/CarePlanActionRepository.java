package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CarePlanActionRepository extends JpaRepository<CarePlanAction, Long> {
    List<CarePlanAction> findByCarePlanIdOrderBySequenceNoAsc(Long carePlanId);
}
