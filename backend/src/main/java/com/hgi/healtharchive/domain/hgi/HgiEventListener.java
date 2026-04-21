package com.hgi.healtharchive.domain.hgi;

import com.hgi.healtharchive.domain.health.TaskCompletionFacade;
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
public class HgiEventListener {

    private final TaskCompletionFacade taskCompletionFacade;

    @Order(20)
    @EventListener
    public void onTaskCompleted(TaskCompletedEvent event) {
        if (!"FULL_H_RECALC".equals(event.getTriggersRecalc())) {
            return;
        }
        if (EventChainGuard.alreadyProcessed(event.getChainId(), "HGI_RECALC")) {
            return;
        }
        taskCompletionFacade.tryRecalculateHgi(event.getPersonaKey());
    }
}
