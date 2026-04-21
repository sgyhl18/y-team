package com.hgi.healtharchive.domain.followup;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MessageService {

    private final MessageRepository messageRepository;

    public List<Map<String, Object>> getConversation(String conversationKey) {
        return messageRepository.findByConversationKeyOrderByCreatedAtAsc(conversationKey)
                .stream()
                .map(this::mapMessage)
                .collect(Collectors.toList());
    }

    public List<Map<String, Object>> getDoctorConversations(String doctorKey) {
        List<Message> latestMessages = new ArrayList<>(messageRepository.findLatestPerConversation(doctorKey));
        Message systemMessage = messageRepository.findLatestByConversationKey("system:" + doctorKey);
        if (systemMessage != null) {
            latestMessages.add(systemMessage);
        }
        latestMessages.sort(Comparator
                .comparing(Message::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(Message::getId, Comparator.nullsLast(Comparator.naturalOrder()))
                .reversed());
        return latestMessages.stream().map(message -> {
            Map<String, Object> conversation = new LinkedHashMap<>();
            conversation.put("conversationKey", message.getConversationKey());
            boolean isSystem = "SYSTEM".equals(message.getSenderType())
                    || (message.getConversationKey() != null && message.getConversationKey().startsWith("system:"));
            if (isSystem) {
                conversation.put("residentKey", "system");
                conversation.put("residentName", "系统通知");
                conversation.put("isSystem", true);
            } else {
                conversation.put("residentKey", doctorKey.equals(message.getReceiverKey())
                        ? message.getSenderKey()
                        : message.getReceiverKey());
                conversation.put("isSystem", false);
            }
            conversation.put("lastMessage", message.getContent());
            conversation.put("lastMessageAt", message.getCreatedAt());
            conversation.put("unreadCount", messageRepository.countByConversationKeyAndReceiverKeyAndStatus(
                    message.getConversationKey(), doctorKey, "SENT"));
            return conversation;
        }).collect(Collectors.toList());
    }

    public Map<String, Object> sendMessage(String conversationKey, String senderType,
                                           String senderKey, String receiverKey,
                                           String content, String messageType) {
        validateConversationParticipant(conversationKey, senderKey);

        Message message = new Message();
        message.setConversationKey(conversationKey);
        message.setSenderType(senderType);
        message.setSenderKey(senderKey);
        message.setReceiverKey(receiverKey);
        message.setContent(content);
        message.setMessageType(messageType != null && !messageType.isBlank() ? messageType : "TEXT");
        message.setStatus("SENT");
        message.setCreatedAt(LocalDateTime.now());
        return mapMessage(messageRepository.save(message));
    }

    public void markRead(String conversationKey, String readerKey) {
        List<Message> unreadMessages = messageRepository.findByConversationKeyOrderByCreatedAtAsc(conversationKey)
                .stream()
                .filter(message -> readerKey.equals(message.getReceiverKey()) && "SENT".equals(message.getStatus()))
                .collect(Collectors.toList());

        unreadMessages.forEach(message -> {
            message.setStatus("READ");
            message.setReadAt(LocalDateTime.now());
        });
        messageRepository.saveAll(unreadMessages);
    }

    private void validateConversationParticipant(String conversationKey, String senderKey) {
        String[] parts = conversationKey.split(":", 2);
        if (parts.length != 2 || (!senderKey.equals(parts[0]) && !senderKey.equals(parts[1]))) {
            throw new IllegalArgumentException("sender_key must be one of the conversation participants");
        }
    }

    private Map<String, Object> mapMessage(Message message) {
        Map<String, Object> mapped = new LinkedHashMap<>();
        mapped.put("id", message.getId());
        mapped.put("conversationKey", message.getConversationKey());
        mapped.put("senderType", message.getSenderType());
        mapped.put("senderKey", message.getSenderKey());
        mapped.put("receiverKey", message.getReceiverKey());
        mapped.put("messageType", message.getMessageType());
        mapped.put("content", message.getContent());
        mapped.put("taskId", message.getTaskId());
        mapped.put("status", message.getStatus());
        mapped.put("readAt", message.getReadAt());
        mapped.put("createdAt", message.getCreatedAt());
        return mapped;
    }
}
