package com.hgi.healtharchive.domain.task.admin;

import com.hgi.healtharchive.domain.task.ProfileTask;

import java.time.LocalDateTime;

/**
 * profile_tasks 实例管理 DTO · S5 补缺 A 2026-04-20。
 *
 * <p>现有 {@code /health/{key}/management-tasks} 端点给参保人看自己,
 * 本 DTO 服务于 {@code /admin/health-tasks} 管理员横向全量视图。
 * 字段选择原则:只暴露管理/运维需要的,不带 HGI boost/积分等面向居民的字段。
 */
public record AdminHealthTaskDto(
        Long id,
        String personaKey,
        String title,
        String taskType,
        String priority,
        Boolean completed,
        String displayStatus,
        // 来源追溯
        String sourceType,
        Long sourceId,
        String generationSource,
        String sourceRuleCode,
        String pathwayCode,
        Long pathwayEnrollmentId,
        Long careGapInstanceId,
        String stageCode,
        // 指派
        String doctorKey,
        // 时间
        LocalDateTime deadlineTime,
        String dueDate
) {
    public static AdminHealthTaskDto from(ProfileTask t) {
        return new AdminHealthTaskDto(
                t.getId(),
                t.getPersonaKey(),
                t.getTitle(),
                t.getTaskType(),
                t.getPriority(),
                t.getCompleted(),
                t.getDisplayStatus(),
                t.getSourceType(),
                t.getSourceId(),
                t.getGenerationSource(),
                t.getSourceRuleCode(),
                t.getPathwayCode(),
                t.getPathwayEnrollmentId(),
                t.getCareGapInstanceId(),
                t.getStageCode(),
                t.getDoctorKey(),
                t.getDeadlineTime(),
                t.getDueDate() != null ? t.getDueDate().toString() : null
        );
    }
}
