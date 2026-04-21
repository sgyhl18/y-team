package com.hgi.healtharchive.infrastructure.push;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class PushNotificationService {

    private final SimpMessagingTemplate messagingTemplate;

    public void pushToUser(String personaKey, Map<String, Object> payload) {
        try {
            messagingTemplate.convertAndSend("/topic/notifications/" + personaKey, payload);
        } catch (Exception e) {
            log.warn("Push failed for {}, silently ignored: {}", personaKey, e.getMessage());
        }
    }
}
