package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.infrastructure.event.CareGapStatusChangedEvent;
import com.hgi.healtharchive.infrastructure.event.EventChainGuard;
import com.hgi.healtharchive.infrastructure.event.TaskCompletedEvent;
import com.hgi.healtharchive.infrastructure.event.VitalRecordedEvent;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class CareGapEventListener {

    private final RuleEngineClient ruleEngineClient;
    private final RuleEngineRequestContextFactory contextFactory;
    private final RuleEngineResultApplier resultApplier;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final CareGapActionService careGapActionService;
    private final ApplicationEventPublisher eventPublisher;

    @Order(10)
    @EventListener
    public void onTaskCompleted(TaskCompletedEvent event) {
        if (event.getCareGapInstanceId() == null) {
            return;
        }
        if (EventChainGuard.alreadyProcessed(event.getChainId(), "CAREGAP_CLOSE")) {
            return;
        }

        CareGapInstance instance = careGapInstanceRepository.findById(event.getCareGapInstanceId()).orElse(null);
        if (instance == null) {
            return;
        }
        if (!"DUE".equals(instance.getStatus()) && !"OVERDUE".equals(instance.getStatus())) {
            return;
        }

        String oldStatus = instance.getStatus();
        String semanticType = event.getTaskSemanticType() != null ? event.getTaskSemanticType() : "OTHER";
        instance.setStatus("CLOSED");
        instance.setClosedConditionKey("TASK_COMPLETED:" + semanticType);
        careGapInstanceRepository.save(instance);

        try {
            careGapActionService.tryCloseRelatedGaps(instance);
        } catch (Exception e) {
            log.warn("Joint close failed after task completion for {}: {}", instance.getGapCode(), e.getMessage());
        }

        eventPublisher.publishEvent(new CareGapStatusChangedEvent(
                event.getPersonaKey(),
                event.getTriggerSource(),
                event.getChainId(),
                instance.getId(),
                instance.getGapCode(),
                instance.getGapName(),
                oldStatus,
                instance.getStatus(),
                "TASK_COMPLETED",
                event.getDoctorKey(),
                event.getTaskTitle(),
                event.getTaskSemanticType()
        ));
    }

    @Order(5)
    @EventListener
    public void onVitalRecorded(VitalRecordedEvent event) {
        if (EventChainGuard.alreadyProcessed(event.getChainId(), "CAREGAP_AUTO_CLOSE")) {
            return;
        }
        try {
            Map<String, Object> closeResult = ruleEngineClient.autoCloseForPersona(
                    event.getPersonaKey(),
                    contextFactory.internal("vital-record-" + event.getPersonaKey())
            );
            int closedCount = resultApplier.applyCareGapAutoCloseResult(event.getPersonaKey(), closeResult);
            if (closedCount > 0) {
                log.info("Vital录入后 remote 引擎关闭 {} 个缺口 for {}", closedCount, event.getPersonaKey());
            }
        } catch (Exception e) {
            log.warn("缺口远程自动关闭失败 for {}: {}", event.getPersonaKey(), e.getMessage());
        }
    }
}
