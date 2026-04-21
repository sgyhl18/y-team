package com.hgi.healtharchive.domain.tag;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.health.VitalCorrectionService;
import com.hgi.healtharchive.infrastructure.event.VitalRecordedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class TagRecomputeEventListener {

    private final TagEngineService tagEngineService;
    private final ObjectMapper objectMapper;

    @Async
    @EventListener
    public void onVitalRecorded(VitalRecordedEvent event) {
        recompute(event.getPersonaKey(), "EVENT_VITAL_RECORDED", event);
    }

    @Async
    @EventListener
    public void onVitalCorrected(VitalCorrectionService.VitalCorrectedEvent event) {
        recompute(event.getPersonaKey(), "EVENT_VITAL_CORRECTED", event);
    }

    private void recompute(String personaKey, String source, Object payload) {
        try {
            tagEngineService.applyTagsWithLog(personaKey, tagEngineService.computeTags(personaKey), source, payload);
        } catch (Exception e) {
            log.warn("Tag recompute failed for {} source={}: {}", personaKey, source, e.getMessage());
        }
    }
}

