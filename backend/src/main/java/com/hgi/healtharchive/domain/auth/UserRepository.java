package com.hgi.healtharchive.domain.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByPhone(String phone);
    Optional<User> findByUserKey(String userKey);
    List<User> findByActiveTrue();
    long countByActivationCompletedAtIsNotNull();
    List<User> findByRoleAndAvailabilityStatus(String role, String availabilityStatus);

    @Modifying
    @Query("update User u set u.availabilityStatus = :status, u.pausedUntil = :pausedUntil where u.userKey = :userKey")
    int updateAvailability(@Param("userKey") String userKey,
                           @Param("status") String status,
                           @Param("pausedUntil") LocalDateTime pausedUntil);

    @Modifying
    @Query("update User u set u.availabilityStatus = 'AVAILABLE', u.pausedUntil = null where u.availabilityStatus = 'PAUSED' and u.pausedUntil is not null and u.pausedUntil <= :now")
    int resumeExpiredPauses(@Param("now") LocalDateTime now);
}
