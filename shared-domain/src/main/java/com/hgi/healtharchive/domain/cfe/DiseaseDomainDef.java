package com.hgi.healtharchive.domain.cfe;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "disease_domain_def")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class DiseaseDomainDef {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "domain_code", nullable = false, unique = true, length = 20)
    private String domainCode;

    @Column(name = "canonical_name", nullable = false, length = 100)
    private String canonicalName;

    @Column(name = "present_feature_code", length = 50)
    private String presentFeatureCode;

    @Column(name = "icd_prefixes_json", length = 500)
    private String icdPrefixesJson;

    @Column(name = "enabled", nullable = false)
    private Boolean enabled;

    @Column(name = "notes", length = 500)
    private String notes;
}
