package com.hgi.healtharchive.domain.insurance;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "audience_tags")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AudienceTag {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50, unique = true)
    private String value;

    @Column(nullable = false, length = 100)
    private String label;

    @Column(length = 100)
    private String category;

    @Column(name = "layer_code", length = 10)
    private String layerCode;

    @Column(columnDefinition = "TEXT")
    private String definition;

    @Column(name = "identification_rules", columnDefinition = "TEXT")
    private String identificationRules;

    @Enumerated(EnumType.STRING)
    @Column(name = "tag_track", nullable = false, columnDefinition = "VARCHAR(30)")
    private TagTrack tagTrack;

    @Column(name = "sort_order")
    private Integer sortOrder;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
