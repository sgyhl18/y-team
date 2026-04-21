package com.hgi.healtharchive.domain.followup;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AppMessageService {

    private final AppMessageRepository appMessageRepository;

    @Transactional
    public AppMessage upsertMessage(String recipientKey, String sender, String topic, String body) {
        LocalDateTime now = LocalDateTime.now();
        LocalDate dedupDate = now.toLocalDate();
        AppMessage message = appMessageRepository
                .findByRecipientKeyAndSenderAndTopicAndDedupDate(recipientKey, sender, topic, dedupDate)
                .orElseGet(() -> {
                    AppMessage created = new AppMessage();
                    created.setId(UUID.randomUUID().toString());
                    created.setRecipientKey(recipientKey);
                    created.setSender(sender);
                    created.setTopic(topic);
                    created.setDedupDate(dedupDate);
                    return created;
                });
        if (message.getBody() != null && message.getBody().equals(body)) {
            // keep read state
        } else {
            message.setReadAt(null);
        }
        message.setBody(body);
        message.setCreatedAt(now);
        message.setExpiresAt(now.plusDays(90));
        return appMessageRepository.save(message);
    }

    public List<AppMessage> getMessages(String recipientKey, boolean unreadOnly) {
        return appMessageRepository.findActiveMessages(recipientKey, LocalDateTime.now(), unreadOnly);
    }

    @Transactional
    public void markRead(String recipientKey, String messageId) {
        appMessageRepository.markRead(recipientKey, messageId, LocalDateTime.now());
    }
}
