package com.hgi.healtharchive.domain.rulerelease;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RuleActiveReleaseRepository extends JpaRepository<RuleActiveRelease, Long> {
    Optional<RuleActiveRelease> findByPackageIdAndEnvironmentAndScopeTypeAndScopeKey(
            Long packageId, String environment, String scopeType, String scopeKey);

    List<RuleActiveRelease> findByPackageIdAndEnvironmentOrderByScopePriorityDescScopeTypeAscScopeKeyAsc(
            Long packageId, String environment);
}
