package com.hgi.healtharchive.domain.resident;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ResidentLtcDetailRepository extends JpaRepository<ResidentLtcDetail, Long> {
    Optional<ResidentLtcDetail> findByPersonaKey(String personaKey);
}
