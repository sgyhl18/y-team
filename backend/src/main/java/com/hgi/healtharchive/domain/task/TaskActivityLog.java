package com.hgi.healtharchive.domain.task;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "task_activity_log")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TaskActivityLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "task_id", nullable = false)
    private Long taskId;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(name = "user_name", nullable = false, length = 64)
    private String userName;

    @Column(name = "user_role", nullable = false, length = 16)
    private String userRole;

    @Column(name = "action_type", nullable = false, length = 32)
    private String actionType;

    @Column(columnDefinition = "TEXT")
    private String note;

    @Column(name = "mention_users_json", columnDefinition = "TEXT")
    private String mentionUsersJson;

    @Column(name = "attachment_urls_json", columnDefinition = "TEXT")
    private String attachmentUrlsJson;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}

