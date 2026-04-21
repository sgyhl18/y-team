package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface LtcApplicationRepository extends JpaRepository<LtcApplication, Long> {
    List<LtcApplication> findAllByOrderByApplyDateDesc();
    List<LtcApplication> findByStatus(String status);
    Page<LtcApplication> findAllByOrderByApplyDateDesc(Pageable pageable);
    Page<LtcApplication> findByStatusOrderByApplyDateDesc(String status, Pageable pageable);
    long countByStatus(String status);
}
