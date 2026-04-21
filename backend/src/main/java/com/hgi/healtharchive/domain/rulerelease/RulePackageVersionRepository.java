package com.hgi.healtharchive.domain.rulerelease;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RulePackageVersionRepository extends JpaRepository<RulePackageVersion, Long> {
    Optional<RulePackageVersion> findByPackageIdAndVersionCode(Long packageId, String versionCode);
    List<RulePackageVersion> findByPackageIdOrderByCreatedAtDesc(Long packageId);
}
