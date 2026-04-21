package com.hgi.healtharchive.domain.benefit;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface PointAccountRepository extends JpaRepository<PointAccount, Long> {
    Optional<PointAccount> findByPersonaKey(String personaKey);
}
