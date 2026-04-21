package com.hgi.healtharchive.domain.caregap;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class OverdueScheduler {

    private final CareGapAdminFacade facade;

    @Scheduled(cron = "0 3 2 * * *")
    public void dailyOverdueSweep() {
        log.info("[OverdueScheduler] Starting daily sweep...");
        int reminded = facade.remindDueGaps();
        log.info("[OverdueScheduler] DUE reminders sent: {}", reminded);

        int transitioned = facade.checkOverdue();
        log.info("[OverdueScheduler] Overdue transitions: {}", transitioned);

        int escalated = facade.escalateLongOverdue();
        log.info("[OverdueScheduler] Escalated to supervisor: {}", escalated);
    }
}
