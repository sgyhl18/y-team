package com.hgi.healtharchive.domain.crossend;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;

public interface ReferralRepository extends JpaRepository<Referral, Long> {
    List<Referral> findByDoctorKeyOrderByCreatedAtDesc(String doctorKey);
    List<Referral> findByPatientKeyOrderByCreatedAtDesc(String patientKey);
    List<Referral> findByDoctorKeyAndPatientKeyOrderByCreatedAtDesc(String doctorKey, String patientKey);
    List<Referral> findByStatusOrderByCreatedAtAsc(String status);
    List<Referral> findByStatusInOrderByCreatedAtAsc(List<String> statuses);
    Page<Referral> findByStatusOrderByCreatedAtDesc(String status, Pageable pageable);
    Page<Referral> findByStatusInAndCreatedAtGreaterThanEqualOrderByCreatedAtDesc(List<String> statuses, LocalDateTime from, Pageable pageable);
    Page<Referral> findByCreatedAtGreaterThanEqualOrderByCreatedAtDesc(LocalDateTime from, Pageable pageable);
    Page<Referral> findByStatusInOrderByCreatedAtDesc(List<String> statuses, Pageable pageable);
    long countByCreatedAtGreaterThanEqual(LocalDateTime from);
}
