package com.hgi.healtharchive.domain.pathway;

import com.hgi.healtharchive.infrastructure.event.EventChainGuard;
import com.hgi.healtharchive.infrastructure.event.TaskCompletedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class PathwayEventListener {

    private final StageTransitionService stageTransitionService;

    @Order(30)
    @EventListener
    public void onTaskCompleted(TaskCompletedEvent event) {
        if (EventChainGuard.alreadyProcessed(event.getChainId(), "PATHWAY_TRANSITION")) {
            return;
        }
        try {
            stageTransitionService.evaluateTransitions(event.getPersonaKey(), event.getTriggerSource(), event.getChainId());
        } catch (Exception e) {
            log.warn("Stage evaluation after task completion failed for {}: {}", event.getPersonaKey(), e.getMessage());
        }
    }
}
