package com.hgi.healtharchive.domain.med;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

@Entity
@Table(name = "med_contracts")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MedContract {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "doctor_name", nullable = false, length = 100)
    private String doctorName;

    @Column(name = "team_name", nullable = false, length = 100)
    private String teamName;

    @Column(name = "insurance_type", nullable = false, length = 50)
    private String insuranceType;

    @Column(name = "contract_date", nullable = false)
    private LocalDate contractDate;

    @Column(name = "contract_end_date")
    private LocalDate contractEndDate;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "last_followup_date")
    private LocalDate lastFollowupDate;

    @Column(name = "next_followup_date")
    private LocalDate nextFollowupDate;

    @Column(name = "chronic_tags", length = 200)
    private String chronicTagsRaw;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate
    void onUpdate() { updatedAt = LocalDateTime.now(); }

    public List<String> getChronicTags() {
        if (chronicTagsRaw == null || chronicTagsRaw.isBlank()) return List.of();
        return Arrays.asList(chronicTagsRaw.split(","));
    }
}
