package com.hgi.healtharchive.domain.bundle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface ActionBundleStepInstanceRepository extends JpaRepository<ActionBundleStepInstance, Long> {
    List<ActionBundleStepInstance> findByBundleInstanceIdOrderByStepCodeAsc(Long bundleInstanceId);
    List<ActionBundleStepInstance> findByPlanIdAndStatusIn(Long planId, Collection<String> statuses);
    List<ActionBundleStepInstance> findByStatusAndDueAtBefore(String status, LocalDateTime cutoff);
}
