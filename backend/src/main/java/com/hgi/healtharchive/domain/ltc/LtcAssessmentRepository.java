package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcAssessmentRepository extends JpaRepository<LtcAssessment, Long> {
    List<LtcAssessment> findAllByOrderByScheduledDateAsc();
    List<LtcAssessment> findByStatus(String status);
    Page<LtcAssessment> findAllByOrderByCreatedAtDesc(Pageable pageable);
    Page<LtcAssessment> findByStatusOrderByCreatedAtDesc(String status, Pageable pageable);
}
