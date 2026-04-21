package com.hgi.healtharchive.domain.specialistsummary;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface SpecialistSummaryTokenRepository extends JpaRepository<SpecialistSummaryToken, String> {

    /**
     * 原子 consume：只有当 token 未使用且未过期时才更新。
     * 返回 1 表示成功消费，返回 0 表示 token 不存在 / 已使用 / 已过期。
     * 原子性由 SQL UPDATE 本身保证，防止并发重放。
     */
    @Modifying(clearAutomatically = true)
    @Query("UPDATE SpecialistSummaryToken t " +
           "SET t.consumedAt = :now, t.consumedByIp = :ip, t.consumedByUa = :ua " +
           "WHERE t.token = :token AND t.consumedAt IS NULL AND t.expiresAt > :now")
    int tryConsume(@Param("token") String token,
                   @Param("now") LocalDateTime now,
                   @Param("ip") String ip,
                   @Param("ua") String ua);
}
