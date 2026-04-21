package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.med.CareGapInstance;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapInstanceDto {
    private Long id;
    private String gapCode;
    private String gapName;
    private String personaKey;
    private String patientName;
    private String dueDate;
    private String anchorDate;
    private String status;
    private String riskLevel;
    private String teamName;
    private String evidenceJson;
    private String exemptReason;
    private String closedConditionKey;

    public static CareGapInstanceDto from(CareGapInstance e) {
        return CareGapInstanceDto.builder()
            .id(e.getId()).gapCode(e.getGapCode()).gapName(e.getGapName())
            .personaKey(e.getPersonaKey()).patientName(e.getPatientName())
            .dueDate(e.getDueDate() != null ? e.getDueDate().toString() : null)
            .anchorDate(e.getAnchorDate() != null ? e.getAnchorDate().toString() : null)
            .status(e.getStatus()).riskLevel(e.getRiskLevel())
            .teamName(e.getTeamName()).evidenceJson(e.getEvidenceJson())
            .exemptReason(e.getExemptReason()).closedConditionKey(e.getClosedConditionKey())
            .build();
    }
}
