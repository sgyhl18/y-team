package com.hgi.healtharchive.domain.health;

import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import com.hgi.healtharchive.infrastructure.event.EventChainGuard;
import com.hgi.healtharchive.infrastructure.event.VitalRecordedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class TaskAutoCompleteListener {

    private final ProfileTaskRepository taskRepository;
    private final TaskCompletionFacade taskCompletionFacade;

    @Order(15)
    @EventListener
    public void onVitalRecorded(VitalRecordedEvent event) {
        if (!"blood_pressure".equals(event.getVitalType())) {
            return;
        }
        if (EventChainGuard.alreadyProcessed(event.getChainId(), "BP_TASK_AUTO_COMPLETE")) {
            return;
        }

        taskRepository.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(event.getPersonaKey()).stream()
                .filter(task -> "blood_pressure".equals(task.getActionType()) && task.getCareGapInstanceId() != null)
                .findFirst()
                .ifPresent(bpTask -> completeTask(event, bpTask));
    }

    private void completeTask(VitalRecordedEvent event, ProfileTask bpTask) {
        try {
            taskCompletionFacade.completeTask(event.getPersonaKey(), bpTask.getId(), "VITAL", event.getChainId());
            log.info("自动完成BP任务 {} for {} (gap {})", bpTask.getId(), event.getPersonaKey(), bpTask.getCareGapInstanceId());
        } catch (Exception e) {
            log.warn("自动完成BP任务失败，回退为仅标记完成: {}", e.getMessage());
            bpTask.setCompleted(true);
            taskRepository.save(bpTask);
        }
    }
}
