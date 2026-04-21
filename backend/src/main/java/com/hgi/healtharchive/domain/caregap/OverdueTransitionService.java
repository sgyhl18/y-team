package com.hgi.healtharchive.domain.caregap;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class OverdueTransitionService {

    private final CareGapInstanceRepository instanceRepo;
    private final CareGapDefRepository defRepo;
    private final CareGapActionService actionService;
    private final ObjectMapper objectMapper;

    @Transactional
    public int checkAndTransitionOverdue() {
        List<CareGapInstance> dueInstances = instanceRepo.findByStatus("DUE");
        int transitioned = 0;
        LocalDate today = LocalDate.now();

        for (CareGapInstance inst : dueInstances) {
            if (inst.getDueDate() == null) {
                continue;
            }
            CareGapDef def = defRepo.findByGapCode(inst.getGapCode()).orElse(null);
            if (def == null) {
                continue;
            }

            int overdueThresholdDays = parseOverdueThreshold(def.getScheduleJson());
            LocalDate overdueDate = inst.getDueDate().plusDays(overdueThresholdDays);
            if (today.isBefore(overdueDate)) {
                continue;
            }

            inst.setStatus("OVERDUE");
            instanceRepo.save(inst);
            transitioned++;

            try {
                actionService.executeActions(inst, "OVERDUE");
            } catch (Exception e) {
                log.error("Auto action execution failed after overdue transition for {}: {}", inst.getGapCode(), e.getMessage(), e);
            }
        }

        log.info("Overdue sweep: {} instances transitioned DUE -> OVERDUE", transitioned);
        return transitioned;
    }

    private int parseOverdueThreshold(String scheduleJson) {
        if (scheduleJson == null || scheduleJson.isBlank()) {
            return 14;
        }
        try {
            JsonNode node = objectMapper.readTree(scheduleJson);
            return node.has("overdue_threshold_days")
                    ? node.get("overdue_threshold_days").asInt(14)
                    : 14;
        } catch (Exception e) {
            return 14;
        }
    }
}
