package com.hgi.healtharchive.domain.plan;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PlanBundleLinkRepository extends JpaRepository<PlanBundleLink, Long> {
    List<PlanBundleLink> findByPlanIdAndLinkStatus(Long planId, String linkStatus);
    List<PlanBundleLink> findByBundleInstanceIdAndLinkStatus(Long bundleInstanceId, String linkStatus);
    List<PlanBundleLink> findByPlanIdAndRelationRoleAndLinkStatus(
            Long planId, String relationRole, String linkStatus);
    Optional<PlanBundleLink> findByPlanIdAndBundleInstanceId(Long planId, Long bundleInstanceId);
}
