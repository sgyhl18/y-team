package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "caregiver_profiles")
public class CaregiverProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "caregiver_key", nullable = false, unique = true, length = 50)
    private String caregiverKey;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(length = 20)
    private String phone;

    @Column(length = 100)
    private String institution;

    @Column(name = "cert_level", length = 50)
    private String certLevel;

    @Column(length = 200)
    private String tags;

    @Column(length = 500)
    private String bio;

    @Column(nullable = false)
    private Boolean active = true;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
