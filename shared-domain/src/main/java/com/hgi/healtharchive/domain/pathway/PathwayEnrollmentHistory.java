package com.hgi.healtharchive.domain.pathway;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "pathway_enrollment_history")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PathwayEnrollmentHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "pathway_code", nullable = false, length = 32)
    private String pathwayCode;

    @Column(name = "from_stage_code", length = 48)
    private String fromStageCode;

    @Column(name = "to_stage_code", length = 48)
    private String toStageCode;

    @Column(name = "from_status", length = 15)
    private String fromStatus;

    @Column(name = "to_status", length = 15)
    private String toStatus;

    @Column(name = "change_reason", nullable = false, length = 30)
    private String changeReason;

    @Column(name = "change_detail_json", columnDefinition = "TEXT")
    private String changeDetailJson;

    @Column(name = "changed_at")
    @Builder.Default
    private LocalDateTime changedAt = LocalDateTime.now();

    @PrePersist
    protected void onCreate() {
        if (changedAt == null) changedAt = LocalDateTime.now();
    }
}
