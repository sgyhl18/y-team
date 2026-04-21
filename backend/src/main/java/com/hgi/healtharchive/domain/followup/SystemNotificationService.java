package com.hgi.healtharchive.domain.followup;

import com.hgi.healtharchive.domain.admin.DoctorProfileRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.infrastructure.push.PushNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class SystemNotificationService {

    private final MessageRepository messageRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final AppMessageService appMessageService;
    private final PushNotificationService pushNotificationService;

    public Message notifyAndGet(String receiverKey, String content) {
        return notifyAndGet(receiverKey, "system_notice", content);
    }

    public Message notifyAndGet(String receiverKey, String topic, String content) {
        if (receiverKey == null || receiverKey.isBlank() || content == null || content.isBlank()) {
            return null;
        }
        Message message = new Message();
        message.setConversationKey("system:" + receiverKey);
        message.setSenderType("SYSTEM");
        message.setSenderKey("system");
        message.setReceiverKey(receiverKey);
        message.setMessageType("SYSTEM");
        message.setContent(content);
        message.setStatus("SENT");
        message.setCreatedAt(LocalDateTime.now());
        Message saved = messageRepository.save(message);
        appMessageService.upsertMessage(
                receiverKey,
                "system",
                topic == null || topic.isBlank() ? "system_notice" : topic,
                content);
        Map<String, Object> payload = pushPayload(saved);
        if (!payload.isEmpty()) {
            pushNotificationService.pushToUser(receiverKey, payload);
        }
        return saved;
    }

    public void notify(String receiverKey, String content) {
        notifyAndGet(receiverKey, content);
    }

    public void notifyWithTopic(String receiverKey, String topic, String content) {
        notifyAndGet(receiverKey, topic, content);
    }

    public String notifyDoctor(String personaKey, String content) {
        String doctorKey = resolveDoctor(personaKey);
        if (doctorKey != null) {
            notify(doctorKey, content);
        }
        return doctorKey;
    }

    public void notifyBoth(String personaKey, String patientContent, String doctorContent) {
        notify(personaKey, patientContent);
        notifyDoctor(personaKey, doctorContent);
    }

    public Map<String, Object> pushPayload(Message message) {
        if (message == null) {
            return Map.of();
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("messageId", message.getId());
        payload.put("receiverKey", message.getReceiverKey());
        payload.put("conversationKey", message.getConversationKey());
        payload.put("messageType", message.getMessageType());
        payload.put("content", message.getContent());
        payload.put("createdAt", message.getCreatedAt() != null ? message.getCreatedAt().toString() : null);
        return payload;
    }

    public String getPatientName(String personaKey) {
        return healthProfileRepository.findByPersonaKey(personaKey)
                .map(HealthProfile::getName)
                .orElse("患者");
    }

    public String resolveDoctor(String personaKey) {
        return healthProfileRepository.findByPersonaKey(personaKey)
                .flatMap(profile -> {
                    if (profile.getDoctorKey() != null && !profile.getDoctorKey().isBlank()) {
                        return java.util.Optional.of(profile.getDoctorKey());
                    }
                    if (profile.getDoctorName() != null && !profile.getDoctorName().isBlank()) {
                        return doctorProfileRepository.findByName(profile.getDoctorName())
                                .map(found -> found.getDoctorKey());
                    }
                    return java.util.Optional.empty();
                })
                .orElseGet(() -> {
                    log.warn("Unable to resolve doctor for personaKey={}", personaKey);
                    return null;
                });
    }
}
