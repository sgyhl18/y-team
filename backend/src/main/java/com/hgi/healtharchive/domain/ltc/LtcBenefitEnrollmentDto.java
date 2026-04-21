package com.hgi.healtharchive.domain.ltc;

import lombok.Data;

@Data
public class LtcBenefitEnrollmentDto {
    private String id, personaKey, patientName, ltcLevel;
    private Integer benefitStandard;
    private String status, effectiveDate, nextAssessDate, caregiverName;
}
