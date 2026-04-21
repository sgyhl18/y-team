package com.hgi.healtharchive.domain.rulerelease;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RulePackageRepository extends JpaRepository<RulePackage, Long> {
    Optional<RulePackage> findByPackageCode(String packageCode);
}
