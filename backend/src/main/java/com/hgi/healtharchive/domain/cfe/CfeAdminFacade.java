package com.hgi.healtharchive.domain.cfe;

import com.hgi.healtharchive.integration.ruleengine.RuleEngineCfeSnapshot;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContext;
import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class CfeAdminFacade {

    private final RuleEngineClient ruleEngineClient;
    private final ObjectProvider<LocalEngineBridge> localEngineBridgeProvider;
    private final CfeFeatureDefRepository defRepo;
    private final CfeFeatureResultHistoryRepository historyRepo;

    public Map<String, Object> evaluateIdentity(String personaKey, RuleEngineRequestContext context) {
        Map<String, Boolean> features = ruleEngineClient.evaluateIdentity(personaKey, context);
        return Map.of(
                "personaKey", personaKey,
                "features", features
        );
    }

    public Map<String, Object> evaluateClinical(String personaKey, RuleEngineRequestContext context) {
        Map<String, Boolean> features = ruleEngineClient.evaluateClinical(personaKey, context);
        return Map.of(
                "personaKey", personaKey,
                "clinicalFeatures", features
        );
    }

    public Map<String, Object> identity(String personaKey, RuleEngineRequestContext context) {
        Set<String> present = ruleEngineClient.getPresentDiseases(personaKey, context);
        return Map.of(
                "personaKey", personaKey,
                "present", present
        );
    }

    public List<CfeFeatureDef> getDefinitions(String semanticRole) {
        if (semanticRole != null && !semanticRole.isBlank()) {
            return defRepo.findBySemanticRoleAndEnabledTrue(semanticRole);
        }
        return defRepo.findByEnabledTrue();
    }

    public RuleEngineCfeSnapshot getSnapshot(String personaKey) {
        return localEngineBridge().buildCfeSnapshot(personaKey);
    }

    public List<CfeFeatureResultHistory> getHistory(String personaKey, String featureCode) {
        if (featureCode != null && !featureCode.isBlank()) {
            return historyRepo.findByPersonaKeyAndFeatureCodeOrderByEvaluatedAtDesc(personaKey, featureCode);
        }
        return historyRepo.findByPersonaKeyOrderByEvaluatedAtDesc(personaKey);
    }

    private LocalEngineBridge localEngineBridge() {
        return localEngineBridgeProvider.getObject();
    }
}
