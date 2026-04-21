package com.hgi.healtharchive.domain.caregap;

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
public class DueReminderService {

    private final CareGapInstanceRepository instanceRepo;
    private final CareGapDefRepository defRepo;
    private final CareGapActionService actionService;

    @Transactional
    public int sendDueReminders() {
        List<CareGapInstance> dueInstances = instanceRepo.findByStatus("DUE");
        int reminded = 0;
        LocalDate today = LocalDate.now();

        for (CareGapInstance inst : dueInstances) {
            if (inst.getDueDate() == null || !today.equals(inst.getDueDate())) {
                continue;
            }
            CareGapDef def = defRepo.findByGapCode(inst.getGapCode()).orElse(null);
            if (def == null) {
                continue;
            }
            actionService.executeActions(inst, "DUE");
            reminded++;
        }

        log.info("Due reminder sweep: {} instances reminded", reminded);
        return reminded;
    }
}
