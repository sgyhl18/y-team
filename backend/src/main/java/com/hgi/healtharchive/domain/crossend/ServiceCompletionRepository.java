package com.hgi.healtharchive.domain.crossend;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ServiceCompletionRepository extends JpaRepository<ServiceCompletion, Long> {
    List<ServiceCompletion> findByPatientKeyAndPatientConfirmedFalseOrderByCreatedAtDesc(String patientKey);
    List<ServiceCompletion> findByPatientKeyOrderByCreatedAtDesc(String patientKey);
    List<ServiceCompletion> findByFollowupTaskIdOrderByCreatedAtDesc(Long followupTaskId);

    // Admin portal queries
    long countByPatientConfirmedFalse();
    long countByPatientConfirmedTrue();
    long countByApprovalStatus(String approvalStatus);
    List<ServiceCompletion> findAllByOrderByCreatedAtDesc();
    List<ServiceCompletion> findByApprovalStatusOrderByCreatedAtDesc(String approvalStatus);
}
