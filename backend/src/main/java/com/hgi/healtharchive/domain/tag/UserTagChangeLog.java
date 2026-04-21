package com.hgi.healtharchive.domain.tag;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "user_tag_change_log")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserTagChangeLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 64)
    private String personaKey;

    @Column(name = "change_type", nullable = false, length = 16)
    private String changeType;

    @Column(name = "tag_value", nullable = false, length = 64)
    private String tagValue;

    @Column(name = "trigger_source", nullable = false, length = 32)
    private String triggerSource;

    @Column(name = "trigger_payload_json", columnDefinition = "TEXT")
    private String triggerPayloadJson;

    @Column(name = "computed_at", nullable = false)
    private LocalDateTime computedAt;

    @PrePersist
    void prePersist() {
        if (computedAt == null) {
            computedAt = LocalDateTime.now();
        }
    }
}

