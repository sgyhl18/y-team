package com.hgi.healtharchive.domain.benefit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface UnlockedBenefitRepository extends JpaRepository<UnlockedBenefit, Long> {
    List<UnlockedBenefit> findByUserIdAndStatusOrderByUnlockedAtDesc(String userId, String status);
    List<UnlockedBenefit> findByUserIdOrderByUnlockedAtDesc(String userId);
    List<UnlockedBenefit> findByStatusAndExpiresAtBefore(String status, LocalDateTime time);
}
