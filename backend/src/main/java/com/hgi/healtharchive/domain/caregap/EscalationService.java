package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.followup.SystemNotificationService;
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
public class EscalationService {

    private static final int ESCALATION_THRESHOLD_DAYS = 30;

    private final CareGapInstanceRepository instanceRepo;
    private final SystemNotificationService notificationService;

    @Transactional
    public int escalateLongOverdue() {
        List<CareGapInstance> overdueInstances = instanceRepo.findByStatus("OVERDUE");
        int escalated = 0;
        LocalDate today = LocalDate.now();

        for (CareGapInstance inst : overdueInstances) {
            if (inst.getUpdatedAt() == null) {
                continue;
            }

            // Only escalate on the exact 30-day mark to avoid daily repeat notifications.
            LocalDate escalationDate = inst.getUpdatedAt().toLocalDate().plusDays(ESCALATION_THRESHOLD_DAYS);
            if (!today.equals(escalationDate)) {
                continue;
            }

            String patientName = notificationService.getPatientName(inst.getPersonaKey());
            String supervisorKey = resolveSupervisor(inst);
            notificationService.notify(supervisorKey,
                    "【升级通知】" + patientName + "的「" + inst.getGapName()
                            + "」已逾期超过30天未处理，请督促跟进");
            escalated++;
        }

        log.info("Escalation sweep: {} instances escalated", escalated);
        return escalated;
    }

    private String resolveSupervisor(CareGapInstance inst) {
        return "admin:default";
    }
}
