package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcBenefitEnrollmentRepository extends JpaRepository<LtcBenefitEnrollment, Long> {
    List<LtcBenefitEnrollment> findAllByOrderByEffectiveDateDesc();
    List<LtcBenefitEnrollment> findByStatus(String status);
    Page<LtcBenefitEnrollment> findAllByOrderByCreatedAtDesc(Pageable pageable);
    Page<LtcBenefitEnrollment> findByStatusOrderByCreatedAtDesc(String status, Pageable pageable);
}
