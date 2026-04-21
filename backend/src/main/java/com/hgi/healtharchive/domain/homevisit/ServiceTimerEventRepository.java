package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceTimerEventRepository extends JpaRepository<ServiceTimerEvent, Long> {
    List<ServiceTimerEvent> findByVisitIdOrderByCreatedAtAsc(Long visitId);
}

