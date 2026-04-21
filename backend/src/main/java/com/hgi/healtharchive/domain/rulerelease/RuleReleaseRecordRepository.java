package com.hgi.healtharchive.domain.rulerelease;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RuleReleaseRecordRepository extends JpaRepository<RuleReleaseRecord, Long> {
    List<RuleReleaseRecord> findByPackageIdOrderByCreatedAtDesc(Long packageId);
}
