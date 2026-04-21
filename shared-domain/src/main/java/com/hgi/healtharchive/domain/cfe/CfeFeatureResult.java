package com.hgi.healtharchive.domain.cfe;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "cfe_feature_result",
       uniqueConstraints = @UniqueConstraint(columnNames = {"persona_key", "feature_code"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CfeFeatureResult {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "feature_code", nullable = false, length = 60)
    private String featureCode;

    @Column(name = "truth_state", nullable = false, length = 10)
    private String truthState;

    @Column(name = "confidence", length = 10)
    private String confidence;

    @Column(name = "value_num", precision = 12, scale = 4)
    private BigDecimal valueNum;

    @Column(name = "value_text", length = 200)
    private String valueText;

    @Column(name = "value_json", columnDefinition = "TEXT")
    private String valueJson;

    @Column(name = "data_completeness", length = 15)
    private String dataCompleteness;

    @Column(name = "evidence_summary", columnDefinition = "TEXT")
    private String evidenceSummary;

    @Column(name = "evidence_ids_json", columnDefinition = "TEXT")
    private String evidenceIdsJson;

    @Column(name = "clinical_event_at")
    private LocalDateTime clinicalEventAt;

    @Column(name = "source_arrived_at")
    private LocalDateTime sourceArrivedAt;

    @Column(name = "evaluated_at")
    private LocalDateTime evaluatedAt;

    @Column(name = "review_at")
    private LocalDateTime reviewAt;

    @Column(name = "valid_until")
    private LocalDateTime validUntil;

    @Column(name = "evidence_source", length = 30)
    private String evidenceSource;

    @PrePersist void onCreate() {
        if (evaluatedAt == null) evaluatedAt = LocalDateTime.now();
        if (dataCompleteness == null) dataCompleteness = "SUFFICIENT";
    }
}
