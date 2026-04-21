package com.hgi.healtharchive.domain.ltc;

import lombok.Data;

@Data
public class LtcReviewCaseDto {
    private String id, personaKey, patientName, caregiverName;
    private String reviewerName, evidenceType, result, reviewDate, notes;
}
