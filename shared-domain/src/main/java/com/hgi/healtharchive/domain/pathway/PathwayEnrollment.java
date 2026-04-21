package com.hgi.healtharchive.domain.pathway;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "pathway_enrollment",
       uniqueConstraints = @UniqueConstraint(columnNames = {"persona_key", "pathway_code"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PathwayEnrollment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "pathway_code", nullable = false, length = 32)
    private String pathwayCode;

    @Column(name = "current_stage_code", nullable = false, length = 48)
    private String currentStageCode;

    @Column(name = "enrolled_at", nullable = false)
    private LocalDateTime enrolledAt;

    @Column(name = "last_stage_change_at", nullable = false)
    private LocalDateTime lastStageChangeAt;

    @Column(name = "stage_change_count", nullable = false)
    @Builder.Default
    private Integer stageChangeCount = 0;

    @Column(length = 15, nullable = false)
    @Builder.Default
    private String status = "ACTIVE";

    @Column(name = "exit_reason", length = 128)
    private String exitReason;

    @Column(name = "exited_at")
    private LocalDateTime exitedAt;

    @Column(name = "entry_reason_json", columnDefinition = "TEXT")
    private String entryReasonJson;

    @Column(name = "last_evaluated_at")
    private LocalDateTime lastEvaluatedAt;
}
