package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "home_visit_records")
public class HomeVisitRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "care_plan_id", nullable = false)
    private Long carePlanId;

    @Column(name = "patient_key", nullable = false)
    private String patientKey;

    @Column(name = "caregiver_key", nullable = false)
    private String caregiverKey;

    @Column(name = "visit_date", nullable = false)
    private LocalDate visitDate;

    @Column(name = "scheduled_time")
    private String scheduledTime;

    @Column(name = "status", nullable = false)
    private String status = "scheduled";

    @Column(name = "execution_json", columnDefinition = "TEXT")
    private String executionJson;

    @Column(name = "timer_state_json", columnDefinition = "TEXT")
    private String timerStateJson;

    @Column(name = "checked_in_at")
    private LocalDateTime checkedInAt;

    @Column(name = "checkin_method", length = 30)
    private String checkinMethod;

    @Column(name = "checkin_review_id", length = 36)
    private String checkinReviewId;

    @Column(name = "caregiver_note")
    private String caregiverNote;

    @Column(name = "patient_confirmed")
    private Boolean patientConfirmed = false;

    @Column(name = "patient_confirm_time")
    private LocalDateTime patientConfirmTime;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
