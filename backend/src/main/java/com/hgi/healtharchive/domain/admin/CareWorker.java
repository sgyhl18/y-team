package com.hgi.healtharchive.domain.admin;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "care_workers")
public class CareWorker {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "cert_type", length = 50)
    private String certType;

    @Column(name = "cert_level", length = 20)
    private String certLevel;

    @Column(length = 20)
    private String phone;

    @Column(length = 20)
    private String status = "active";

    @Column(name = "sort_order")
    private Integer sortOrder = 0;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
