package com.hgi.healtharchive.domain.hgi;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface HgiBatchRecalcLogRepository extends JpaRepository<HgiBatchRecalcLog, Long> {
    List<HgiBatchRecalcLog> findTop10ByOrderByStartedAtDesc();
}
