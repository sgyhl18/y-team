package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "peer_rank_snapshots")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PeerRankSnapshot {

    @Id
    @Column(name = "bucket_code", length = 16)
    private String bucketCode;

    @Column(name = "sample_size", nullable = false)
    private Integer sampleSize;

    @Column(name = "hgi_p10", nullable = false)
    private Integer hgiP10;

    @Column(name = "hgi_p25", nullable = false)
    private Integer hgiP25;

    @Column(name = "hgi_p50", nullable = false)
    private Integer hgiP50;

    @Column(name = "hgi_p75", nullable = false)
    private Integer hgiP75;

    @Column(name = "hgi_p90", nullable = false)
    private Integer hgiP90;

    @Column(name = "hgi_distribution_json", nullable = false, columnDefinition = "TEXT")
    private String hgiDistributionJson;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}

