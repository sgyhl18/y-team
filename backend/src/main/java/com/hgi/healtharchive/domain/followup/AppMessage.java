package com.hgi.healtharchive.domain.followup;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "app_messages")
@Data
public class AppMessage {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "recipient_key", nullable = false, length = 100)
    private String recipientKey;

    @Column(nullable = false, length = 100)
    private String sender;

    @Column(nullable = false, length = 100)
    private String topic;

    @Column(name = "dedup_date", nullable = false)
    private LocalDate dedupDate;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "read_at")
    private LocalDateTime readAt;
}
