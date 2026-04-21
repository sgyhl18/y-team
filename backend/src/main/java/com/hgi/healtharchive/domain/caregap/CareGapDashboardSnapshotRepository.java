package com.hgi.healtharchive.domain.caregap;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface CareGapDashboardSnapshotRepository extends JpaRepository<CareGapDashboardSnapshot, Long> {
    @Query("select max(c.snapshotAt) from CareGapDashboardSnapshot c")
    Optional<LocalDateTime> findLatestSnapshotTime();

    List<CareGapDashboardSnapshot> findAllBySnapshotAt(LocalDateTime snapshotAt);
}

