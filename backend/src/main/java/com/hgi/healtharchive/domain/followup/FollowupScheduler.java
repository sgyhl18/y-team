package com.hgi.healtharchive.domain.followup;

import com.hgi.healtharchive.domain.admin.DoctorProfileRepository;
import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class FollowupScheduler {

    private final ChronicDiseaseRepository chronicDiseaseRepository;
    private final FollowupRuleRepository followupRuleRepository;
    private final FollowupTaskRepository followupTaskRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final SystemNotificationService notificationService;

    @Scheduled(cron = "0 0 8 * * *")
    public void generateFollowupTasks() {
        log.info("[Scheduler] Generating followup tasks...");
        List<FollowupRule> rules = followupRuleRepository.findByEnabledTrue();

        for (FollowupRule rule : rules) {
            List<ChronicDisease> patients = chronicDiseaseRepository.findByIcdCode(rule.getDiseaseIcd());
            for (ChronicDisease cd : patients) {
                String patientKey = cd.getPersonaKey();

                List<FollowupTask> existing = followupTaskRepository
                        .findByPatientKeyAndDiseaseNameOrderByDueDateDesc(patientKey, rule.getDiseaseName());

                LocalDate today = LocalDate.now();
                if (!existing.isEmpty()) {
                    LocalDate lastDue = existing.get(0).getDueDate();
                    if (today.isBefore(lastDue.plusDays(rule.getFrequencyDays()))) {
                        continue; // not yet due
                    }
                }

                FollowupTask task = new FollowupTask();
                task.setPatientKey(patientKey);
                String doctorKey = notificationService.resolveDoctor(patientKey);
                if (doctorKey == null || doctorKey.isBlank()) {
                    log.error("MONITOR: no doctor for patient {}, skipping followup task generation for disease {}",
                            patientKey, rule.getDiseaseName());
                    continue;
                }
                task.setDoctorKey(doctorKey);
                task.setDiseaseName(rule.getDiseaseName());
                task.setDueDate(today);
                task.setStatus("pending");
                followupTaskRepository.save(task);
                String patientName = notificationService.getPatientName(patientKey);
                notificationService.notify(task.getDoctorKey(),
                        "新随访任务：" + rule.getDiseaseName() + "（" + patientName + "），请及时处理");
                log.info("[Scheduler] Created followup task for patient={} disease={}", patientKey, rule.getDiseaseName());
            }
        }
    }
}
