package com.hgi.healtharchive.domain.ltcdispatch;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_caregivers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LtcCaregiver {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(length = 20)
    private String phone;

    @Column(length = 100)
    private String org;

    @Column(name = "caregiver_key", length = 50)
    private String caregiverKey;

    @Column(precision = 3, scale = 1)
    private BigDecimal rating;

    @Column(length = 300)
    private String specialties;

    @Column
    private Boolean available;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
