package com.hgi.healtharchive.domain.alert;

import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.health.EmergencyContactService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.concurrent.CompletableFuture;

@Service
@RequiredArgsConstructor
@Slf4j
public class AlertDispatcherService {

    private final SystemNotificationService notificationService;
    private final EmergencyContactService emergencyContactService;
    private final SmsAlertService smsAlertService;
    private final PhoneCallAlertService phoneCallAlertService;
    private final CriticalRateLimiter criticalRateLimiter;

    public void dispatch(String personaKey, AlertPriority priority, String message) {
        if (personaKey == null || personaKey.isBlank() || priority == null || message == null || message.isBlank()) {
            throw new IllegalArgumentException("告警参数不完整");
        }
        List<String> phones = emergencyContactService.getSortedPhones(personaKey);
        switch (priority) {
            case NORMAL -> notificationService.notifyWithTopic(personaKey, "resident_alert", message);
            case RED_ALERT -> {
                CompletableFuture.runAsync(() -> notificationService.notifyWithTopic(personaKey, "red_alert", message));
                CompletableFuture.runAsync(() -> smsAlertService.send(phones, message));
            }
            case CRITICAL -> {
                CompletableFuture.runAsync(() -> smsAlertService.send(phones, message));
                if (criticalRateLimiter.allowPhoneCall(personaKey)) {
                    CompletableFuture.runAsync(() -> phoneCallAlertService.callChain(phones, message));
                } else {
                    log.warn("Phone call rate limit hit for {}, SMS still dispatched", personaKey);
                }
            }
        }
    }
}
