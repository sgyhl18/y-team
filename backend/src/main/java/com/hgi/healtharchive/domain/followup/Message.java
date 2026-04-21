package com.hgi.healtharchive.domain.followup;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "messages")
public class Message {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "conversation_key", nullable = false, length = 100)
    private String conversationKey;

    @Column(name = "sender_type", nullable = false, length = 10)
    private String senderType;

    @Column(name = "sender_key", nullable = false, length = 50)
    private String senderKey;

    @Column(name = "receiver_key", nullable = false, length = 50)
    private String receiverKey;

    @Column(name = "message_type", nullable = false, length = 20)
    private String messageType = "TEXT";

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "task_id")
    private Long taskId;

    @Column(nullable = false, length = 20)
    private String status = "SENT";

    @Column(name = "read_at")
    private LocalDateTime readAt;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
