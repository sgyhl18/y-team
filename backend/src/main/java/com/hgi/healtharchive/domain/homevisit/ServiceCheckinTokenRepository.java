package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface ServiceCheckinTokenRepository extends JpaRepository<ServiceCheckinToken, String> {
    Optional<ServiceCheckinToken> findByToken(String token);

    @Modifying
    @Query("update ServiceCheckinToken t set t.expiresAt = :now where t.visitId = :visitId and t.usedAt is null and t.expiresAt > :now")
    int invalidateExistingTokens(@Param("visitId") Long visitId, @Param("now") LocalDateTime now);
}
