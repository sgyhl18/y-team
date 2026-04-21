package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;

public interface CaregiverOrderRejectionRepository extends JpaRepository<CaregiverOrderRejection, Long> {
    long countByCaregiverKeyAndRejectedAtBetweenAndAutoTimeoutFalse(String caregiverKey, LocalDateTime from, LocalDateTime to);
}
