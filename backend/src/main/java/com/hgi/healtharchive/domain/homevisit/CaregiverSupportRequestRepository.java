package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CaregiverSupportRequestRepository extends JpaRepository<CaregiverSupportRequest, Long> {
    Optional<CaregiverSupportRequest> findTopByVisitIdOrderByRequestedAtDesc(Long visitId);
    List<CaregiverSupportRequest> findByRequestorKeyOrderByRequestedAtDesc(String requestorKey);
}
