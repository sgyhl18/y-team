package com.hgi.healtharchive.domain.followup;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class TaskReminderService {

    private final FollowupTaskRepository followupTaskRepository;
    private final ReminderDeliveryLogRepository reminderDeliveryLogRepository;
    private final SystemNotificationService notificationService;

    @Transactional
    public Map<String, Object> sendReminder(Long taskId) {
        FollowupTask task = followupTaskRepository.findById(taskId)
                .orElseThrow(() -> new IllegalArgumentException("Task not found: " + taskId));
        notificationService.notify(task.getPatientKey(),
                "随访提醒：" + (task.getDiseaseName() != null ? task.getDiseaseName() : "健康任务") +
                        "，请尽快处理，30分钟未回执将触发短信兜底。");
        ReminderDeliveryLog logRecord = new ReminderDeliveryLog();
        logRecord.setTaskId(taskId);
        logRecord.setPersonaKey(task.getPatientKey());
        logRecord.setChannel("APP");
        logRecord.setSentAt(LocalDateTime.now());
        reminderDeliveryLogRepository.save(logRecord);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("taskId", taskId);
        result.put("sent", true);
        result.put("fallbackWindowMinutes", 30);
        return result;
    }

    @Transactional
    public void acknowledge(Long taskId) {
        reminderDeliveryLogRepository.findTopByTaskIdAndChannelOrderBySentAtDesc(taskId, "APP")
                .ifPresent(logRecord -> {
                    if (logRecord.getAcknowledgedAt() == null) {
                        logRecord.setAcknowledgedAt(LocalDateTime.now());
                        reminderDeliveryLogRepository.save(logRecord);
                    }
                });
    }

    @Transactional
    @Scheduled(cron = "0 */5 * * * *")
    public void fallbackToSms() {
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(30);
        List<ReminderDeliveryLog> pending = reminderDeliveryLogRepository
                .findByChannelAndSentAtBeforeAndAcknowledgedAtIsNull("APP", cutoff);
        for (ReminderDeliveryLog logRecord : pending) {
            notificationService.notify(logRecord.getPersonaKey(), "短信提醒：您有未处理的随访任务，请尽快查看。");
            ReminderDeliveryLog sms = new ReminderDeliveryLog();
            sms.setTaskId(logRecord.getTaskId());
            sms.setPersonaKey(logRecord.getPersonaKey());
            sms.setChannel("SMS");
            sms.setSentAt(LocalDateTime.now());
            reminderDeliveryLogRepository.save(sms);
            logRecord.setAcknowledgedAt(LocalDateTime.now());
            reminderDeliveryLogRepository.save(logRecord);
        }
    }

    @Transactional
    @Scheduled(cron = "0 5 * * * *")
    public void autoUpgradeOverdueTasks() {
        LocalDate today = LocalDate.now();
        List<FollowupTask> tasks = followupTaskRepository
                .findByStatusInAndDueDateBefore(List.of("pending", "called"), today);
        for (FollowupTask task : tasks) {
            task.setStatus("overdue");
        }
        if (!tasks.isEmpty()) {
            followupTaskRepository.saveAll(tasks);
            log.info("Auto-upgraded {} followup tasks to overdue", tasks.size());
        }
    }
}
