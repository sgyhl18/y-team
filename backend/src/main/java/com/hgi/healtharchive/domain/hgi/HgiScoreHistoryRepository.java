package com.hgi.healtharchive.domain.hgi;

import org.springframework.data.jpa.repository.JpaRepository;

public interface HgiScoreHistoryRepository extends JpaRepository<HgiScoreHistory, Long> {
    boolean existsByPersonaKeyAndSnapshotMonth(String personaKey, String snapshotMonth);
}
