package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.health.VitalCorrectionService;
import com.hgi.healtharchive.infrastructure.event.EventChainGuard;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class VitalCorrectionCareGapListener {

    private final RuleEngineClient ruleEngineClient;
    private final RuleEngineRequestContextFactory contextFactory;
    private final RuleEngineResultApplier resultApplier;

    @Async
    @EventListener
    public void onVitalCorrected(VitalCorrectionService.VitalCorrectedEvent event) {
        String chainId = event.getChainId() != null && !event.getChainId().isBlank()
                ? event.getChainId()
                : "vital-corrected-" + event.getVitalId();
        if (EventChainGuard.alreadyProcessed(chainId, "CAREGAP_REEVAL_AFTER_VITAL_CORRECTION")) {
            return;
        }

        try {
            Map<String, Object> closeResult = ruleEngineClient.autoCloseForPersona(
                    event.getPersonaKey(),
                    contextFactory.internal("vital-correct-close-" + event.getPersonaKey())
            );
            int closedCount = resultApplier.applyCareGapAutoCloseResult(event.getPersonaKey(), closeResult);

            Map<String, Object> evaluateResult = ruleEngineClient.evaluateCareGap(
                    event.getPersonaKey(),
                    contextFactory.internal("vital-correct-eval-" + event.getPersonaKey())
            );
            resultApplier.applyCareGapResult(event.getPersonaKey(), evaluateResult);

            log.debug("Care gap re-evaluated after vital correction for personaKey={}, vitalId={}, closed={}",
                    event.getPersonaKey(), event.getVitalId(), closedCount);
        } catch (IllegalStateException ex) {
            log.debug("Skip care gap re-evaluation after vital correction for {} because rule engine is unavailable: {}",
                    event.getPersonaKey(), ex.getMessage());
        } catch (Exception ex) {
            log.warn("Care gap re-evaluation failed after vital correction for {}: {}",
                    event.getPersonaKey(), ex.getMessage());
        }
    }
}
