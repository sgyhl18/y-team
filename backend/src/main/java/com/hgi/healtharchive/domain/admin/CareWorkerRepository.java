package com.hgi.healtharchive.domain.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CareWorkerRepository extends JpaRepository<CareWorker, Long> {
    List<CareWorker> findAllByOrderBySortOrderAsc();
}
