package com.hgi.healtharchive.domain.claims;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface ClaimRepository extends JpaRepository<Claim, Long> {
    List<Claim> findByPersonaKey(String personaKey);
    List<Claim> findByPersonaKeyAndClaimDateGreaterThanEqual(String personaKey, LocalDate claimDate);
}
