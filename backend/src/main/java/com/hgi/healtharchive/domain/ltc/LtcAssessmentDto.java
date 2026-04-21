package com.hgi.healtharchive.domain.ltc;

import lombok.Data;

@Data
public class LtcAssessmentDto {
    private String id, personaKey, patientName, assessorName;
    private String scheduledDate, actualDate, ltcLevelResult, status;
    private String address, disabilityDesc;
    private java.util.List<String> primaryDiseases;
    private Integer adlScore;
}
