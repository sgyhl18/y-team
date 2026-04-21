package com.hgi.healtharchive.domain.admin;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "doctor_profiles")
public class DoctorProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "doctor_key", nullable = false, unique = true, length = 50)
    private String doctorKey;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(length = 20)
    private String phone;

    @Column(length = 50)
    private String department;

    @Column(length = 50)
    private String title;

    @Column(length = 100)
    private String specialty;

    @Column(name = "service_area", length = 100)
    private String serviceArea;

    @Column(length = 100)
    private String institution;

    @Column(length = 500)
    private String bio;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
