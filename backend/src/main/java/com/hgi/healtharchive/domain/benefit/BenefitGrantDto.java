package com.hgi.healtharchive.domain.benefit;

import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
public class BenefitGrantDto {
    private Long id;
    private String grantNo;
    private String personaKey;
    private String personaName;
    private String personaDisplayName;
    private String sourceType;
    private String sourceRef;
    private String grantType;
    private BigDecimal amount;
    private String description;
    private LocalDate expiresAt;
    private String status;
    private LocalDateTime grantedAt;
    private LocalDateTime redeemedAt;
    private String adminNote;
    private String createdBy;

    public static BenefitGrantDto from(BenefitGrant e) {
        BenefitGrantDto dto = new BenefitGrantDto();
        dto.setId(e.getId());
        dto.setGrantNo(e.getGrantNo());
        dto.setPersonaKey(e.getPersonaKey());
        dto.setPersonaName(e.getPersonaName());
        dto.setPersonaDisplayName(e.getPersonaName() != null ? e.getPersonaName() : e.getPersonaKey());
        dto.setSourceType(e.getSourceType());
        dto.setSourceRef(e.getSourceRef());
        dto.setGrantType(e.getGrantType());
        dto.setAmount(e.getAmount());
        dto.setDescription(e.getDescription());
        dto.setExpiresAt(e.getExpiresAt());
        dto.setStatus(e.getStatus());
        dto.setGrantedAt(e.getGrantedAt());
        dto.setRedeemedAt(e.getRedeemedAt());
        dto.setAdminNote(e.getAdminNote());
        dto.setCreatedBy(e.getCreatedBy());
        return dto;
    }
}
