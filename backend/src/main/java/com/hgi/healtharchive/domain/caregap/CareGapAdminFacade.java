package com.hgi.healtharchive.domain.caregap;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineModeProperties;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContext;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class CareGapAdminFacade {

    private final RuleEngineClient ruleEngineClient;
    private final RuleEngineModeProperties properties;
    private final RuleEngineResultApplier resultApplier;
    private final AdminCareGapService service;
    private final OverdueTransitionService overdueTransitionService;
    private final DueReminderService dueReminderService;
    private final EscalationService escalationService;

    public List<CareGapDefDto> getDefs(String diseaseCategory) {
        return service.getDefs(diseaseCategory);
    }

    public CareGapDefDto getDef(String gapCode) {
        return service.getDefByCode(gapCode);
    }

    public CareGapDefDto updateDef(String gapCode, CareGapDefDto dto) {
        return service.updateDef(gapCode, dto);
    }

    public List<CareGapThresholdProfileDto> getProfiles() {
        return service.getProfiles();
    }

    public List<CareGapFieldMappingDto> getFieldMappings() {
        return service.getFieldMappings();
    }

    public List<CareGapInstanceDto> getInstances(String status, String gapCode) {
        return service.getInstances(status, gapCode);
    }

    public CareGapSummaryDto getSummary() {
        return service.getSummary();
    }

    public CareGapInstanceDto closeInstance(Long id, Map<String, String> body) {
        return service.closeInstance(id, body);
    }

    public CareGapInstanceDto exemptInstance(Long id, Map<String, String> body) {
        return service.exemptInstance(id, body);
    }

    public CareGapInstanceDto waiverInstance(Long id, Map<String, String> body) {
        return service.waiverInstance(id, body);
    }

    public CareGapInstanceDto addEvidence(Long id, Map<String, String> body) {
        return service.addEvidence(id, body);
    }

    public int checkOverdue() {
        return overdueTransitionService.checkAndTransitionOverdue();
    }

    public int evaluateAll() {
        return service.evaluateAllViaRemote(ruleEngineClient, properties, resultApplier);
    }

    public Map<String, Object> evaluatePersona(String personaKey, RuleEngineRequestContext context) {
        Map<String, Object> result = ruleEngineClient.evaluateCareGap(personaKey, context);
        if (properties.isRemote()) {
            resultApplier.applyCareGapResult(personaKey, result);
        }
        return result;
    }

    public int autoClose() {
        return service.autoCloseEligible();
    }

    public Map<String, Object> dispatchInstance(Long id, Map<String, Object> body) {
        return service.dispatchGapToDoctor(id, body);
    }

    public int reEvaluateTriggers() {
        return service.reEvaluatePendingTriggers();
    }

    public int remindDueGaps() {
        return dueReminderService.sendDueReminders();
    }

    public int escalateLongOverdue() {
        return escalationService.escalateLongOverdue();
    }
}
