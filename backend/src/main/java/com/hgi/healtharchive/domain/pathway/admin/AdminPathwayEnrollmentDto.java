package com.hgi.healtharchive.domain.pathway.admin;

import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;

import java.time.LocalDateTime;

/**
 * pathway_enrollment 实例管理 DTO · S5 补缺 B 2026-04-20。
 *
 * <p>admin 横向查看所有居民在专病路径上的进展(哪人在哪条 pathway 哪个 stage)。
 */
public record AdminPathwayEnrollmentDto(
        Long id,
        String personaKey,
        String pathwayCode,
        String currentStageCode,
        String status,
        Integer stageChangeCount,
        LocalDateTime enrolledAt,
        LocalDateTime lastStageChangeAt,
        LocalDateTime lastEvaluatedAt,
        String exitReason,
        LocalDateTime exitedAt,
        String entryReasonJson
) {
    public static AdminPathwayEnrollmentDto from(PathwayEnrollment e) {
        return new AdminPathwayEnrollmentDto(
                e.getId(),
                e.getPersonaKey(),
                e.getPathwayCode(),
                e.getCurrentStageCode(),
                e.getStatus(),
                e.getStageChangeCount(),
                e.getEnrolledAt(),
                e.getLastStageChangeAt(),
                e.getLastEvaluatedAt(),
                e.getExitReason(),
                e.getExitedAt(),
                e.getEntryReasonJson()
        );
    }
}
