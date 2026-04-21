package com.hgi.healtharchive.domain.caregap;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContext;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class CareGapActionService {

    private final AdminCareGapService gapService;
    private final SystemNotificationService notificationService;
    private final CareGapDefRepository defRepo;
    private final CareGapInstanceRepository instanceRepo;
    private final ObjectMapper objectMapper;
    private final RuleEngineClient ruleEngineClient;
    private final RuleEngineRequestContextFactory contextFactory;
    private final RuleEngineResultApplier resultApplier;

    public void executeActions(CareGapInstance instance, String trigger) {
        CareGapDef def = defRepo.findByGapCode(instance.getGapCode()).orElse(null);
        if (def == null || def.getAutoActionsJson() == null) {
            return;
        }

        List<AutoAction> actions = parseActions(def.getAutoActionsJson());
        for (AutoAction action : actions) {
            if (!trigger.equalsIgnoreCase(action.trigger())) {
                continue;
            }
            try {
                switch (action.action()) {
                    case "CREATE_WORK_ORDER" -> handleCreateTask(instance, action, def);
                    case "REMIND" -> handleRemind(instance, trigger, def);
                    case "PUSH_NOTIFICATION" ->
                            log.info("Skip PUSH_NOTIFICATION template execution for {} until template engine is available", instance.getGapCode());
                    default -> log.warn("Unknown auto action type {} for gap {}", action.action(), instance.getGapCode());
                }
            } catch (Exception e) {
                log.error("Action execution failed for {} / {}: {}", instance.getGapCode(), action.action(), e.getMessage(), e);
            }
        }
    }

    public void tryCloseRelatedGaps(CareGapInstance closedInstance) {
        CareGapDef def = defRepo.findByGapCode(closedInstance.getGapCode()).orElse(null);
        if (def == null) {
            return;
        }

        List<String> closesGapCodes = parseClosesGapCodes(def.getScheduleJson());
        if (closesGapCodes.isEmpty()) {
            return;
        }

        for (String relatedGapCode : closesGapCodes) {
            List<CareGapInstance> relatedInstances = instanceRepo.findByPersonaKeyAndGapCodeAndStatusIn(
                    closedInstance.getPersonaKey(), relatedGapCode, List.of("DUE", "OVERDUE"));
            for (CareGapInstance related : relatedInstances) {
                related.setStatus("CLOSED");
                related.setClosedConditionKey("COMBO_JOINT_CLOSE");
                instanceRepo.save(related);
                log.info("Joint close: {} closed via {}", relatedGapCode, closedInstance.getGapCode());
            }
        }
    }

    public int reEvaluateGapAfterTaskCompletion(String personaKey) {
        if (personaKey == null || personaKey.isBlank()) {
            return 0;
        }

        try {
            RuleEngineRequestContext ctx = contextFactory.internal("doctor-task-complete-" + personaKey);
            Map<String, Object> closeResult = ruleEngineClient.autoCloseForPersona(personaKey, ctx);
            int closed = resultApplier.applyCareGapAutoCloseResult(personaKey, closeResult);
            log.info("Care gap re-evaluation completed for personaKey={}, closed={}", personaKey, closed);
            return closed;
        } catch (IllegalStateException ex) {
            log.warn("Skip care gap re-evaluation for personaKey={} because rule engine is unavailable: {}", personaKey, ex.getMessage());
            return 0;
        }
    }

    private void handleCreateTask(CareGapInstance instance, AutoAction action, CareGapDef def) {
        String doctorKey = notificationService.resolveDoctor(instance.getPersonaKey());
        if (doctorKey == null || doctorKey.isBlank()) {
            log.error("MONITOR: no doctor for patient {}, skipping auto-dispatch for gap {}",
                    instance.getPersonaKey(), instance.getGapCode());
            return;
        }

        Map<String, Object> dispatchResult = gapService.autoDispatchGapToDoctor(
                instance.getId(), doctorKey, action.workOrderType());
        if (Boolean.TRUE.equals(dispatchResult.get("skipped"))) {
            return;
        }

        String patientName = notificationService.getPatientName(instance.getPersonaKey());
        String statusText = "OVERDUE".equalsIgnoreCase(instance.getStatus()) ? "已逾期" : "已到期";
        notificationService.notify(doctorKey,
                patientName + "的「" + def.getGapName() + "」" + statusText + "，系统已自动派发任务，请及时处理");
    }

    private void handleRemind(CareGapInstance instance, String trigger, CareGapDef def) {
        String patientName = notificationService.getPatientName(instance.getPersonaKey());
        String gapName = def.getGapName();
        if ("DUE".equalsIgnoreCase(trigger)) {
            notificationService.notifyBoth(
                    instance.getPersonaKey(),
                    "您有一项健康任务：「" + gapName + "」即将到期，请尽快完成",
                    patientName + "的「" + gapName + "」即将到期，请安排处理"
            );
            return;
        }

        notificationService.notifyBoth(
                instance.getPersonaKey(),
                "您有一项健康任务：「" + gapName + "」已逾期，请尽快完成",
                patientName + "的「" + gapName + "」已逾期，请尽快处理"
        );
    }

    private List<AutoAction> parseActions(String json) {
        if (json == null || json.isBlank() || "{}".equals(json.trim())) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<List<AutoAction>>() {});
        } catch (Exception e) {
            log.warn("Failed to parse auto_actions_json: {}", json, e);
            return List.of();
        }
    }

    private List<String> parseClosesGapCodes(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            Map<String, Object> raw = objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
            Object codes = raw.get("closes_gap_codes");
            if (codes instanceof Collection<?> collection) {
                return collection.stream()
                        .filter(String.class::isInstance)
                        .map(String.class::cast)
                        .filter(code -> !code.isBlank())
                        .toList();
            }
        } catch (Exception e) {
            log.warn("Failed to parse closes_gap_codes from schedule_json: {}", json, e);
        }
        return List.of();
    }

    private record AutoAction(
            String trigger,
            String action,
            @JsonProperty("work_order_type") String workOrderType,
            String template
    ) {}
}
