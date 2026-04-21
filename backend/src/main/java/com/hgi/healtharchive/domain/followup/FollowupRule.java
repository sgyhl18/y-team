package com.hgi.healtharchive.domain.followup;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "followup_rules")
public class FollowupRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "disease_icd", nullable = false)
    private String diseaseIcd;

    @Column(name = "disease_name", nullable = false)
    private String diseaseName;

    @Column(name = "frequency_days", nullable = false)
    private int frequencyDays = 90;

    @Column(name = "visit_type", nullable = false)
    private String visitType = "phone";

    @Column(name = "checklist_json", columnDefinition = "TEXT")
    private String checklistJson;

    @Column(name = "enabled")
    private boolean enabled = true;
}
