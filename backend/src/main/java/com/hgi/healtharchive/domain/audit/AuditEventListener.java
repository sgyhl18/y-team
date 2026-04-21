package com.hgi.healtharchive.domain.audit;

import com.hgi.healtharchive.infrastructure.event.CareGapStatusChangedEvent;
import com.hgi.healtharchive.infrastructure.event.PathwayStageChangedEvent;
import com.hgi.healtharchive.infrastructure.event.TaskCompletedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class AuditEventListener {

    private final HealthEventLogService healthEventLogService;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onTaskCompleted(TaskCompletedEvent event) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("taskId", event.getTaskId());
        context.put("taskType", event.getTaskType());
        context.put("clinicalContextKey", event.getClinicalContextKey());
        context.put("triggerSource", event.getTriggerSource());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("newStatus", "COMPLETED");
        result.put("completedAt", LocalDateTime.now().toString());
        healthEventLogService.logAgentEvent(
                event.getPersonaKey(),
                HealthEventType.TASK_COMPLETED,
                "task",
                event.getTaskId() != null ? String.valueOf(event.getTaskId()) : null,
                event.getPersonaKey(),
                "profile_task",
                event.getTaskId() != null ? String.valueOf(event.getTaskId()) : null,
                "任务已完成",
                context,
                result,
                null
        );
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCareGapStatusChanged(CareGapStatusChangedEvent event) {
        if (!"CLOSED".equals(event.getNewStatus())) {
            return;
        }
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("gapId", event.getInstanceId());
        context.put("gapType", event.getGapCode());
        context.put("closedBy", event.getTriggerSource());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("status", event.getNewStatus());
        result.put("reason", event.getReason());
        healthEventLogService.logAgentEvent(
                event.getPersonaKey(),
                HealthEventType.CARE_GAP_CLOSED,
                "caregap",
                event.getInstanceId() != null ? String.valueOf(event.getInstanceId()) : null,
                event.getPersonaKey(),
                "care_gap_instance",
                event.getInstanceId() != null ? String.valueOf(event.getInstanceId()) : null,
                "照护缺口已关闭",
                context,
                result,
                null
        );
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPathwayChanged(PathwayStageChangedEvent event) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("pathwayId", event.getEnrollmentId());
        context.put("pathwayCode", event.getPathwayCode());
        context.put("triggerSource", event.getTriggerSource());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("oldStage", event.getOldStage());
        result.put("newStage", event.getNewStage());
        result.put("reason", event.getReason());
        healthEventLogService.logAgentEvent(
                event.getPersonaKey(),
                HealthEventType.PATHWAY_CHANGED,
                "pathway",
                event.getEnrollmentId() != null ? String.valueOf(event.getEnrollmentId()) : null,
                "system",
                "pathway_enrollment",
                event.getEnrollmentId() != null ? String.valueOf(event.getEnrollmentId()) : null,
                "路径阶段已变更",
                context,
                result,
                null
        );
    }
}
