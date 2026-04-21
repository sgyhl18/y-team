package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "service_checkin_reviews")
@Data
public class ServiceCheckinReview {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "visit_id", nullable = false)
    private Long visitId;

    @Column(name = "caregiver_id", nullable = false, length = 64)
    private String caregiverId;

    @Column(name = "photo_url", nullable = false, length = 500)
    private String photoUrl;

    @Column(nullable = false, length = 20)
    private String status = "PENDING_REVIEW";

    @Column(name = "submitted_at", nullable = false)
    private LocalDateTime submittedAt;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "reviewer_id", length = 64)
    private String reviewerId;

    @Column(name = "review_note", length = 500)
    private String reviewNote;
}
