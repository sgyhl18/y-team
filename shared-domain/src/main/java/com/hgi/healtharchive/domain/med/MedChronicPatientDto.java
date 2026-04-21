package com.hgi.healtharchive.domain.med;
import lombok.Data;

@Data
public class MedChronicPatientDto {
    private String personaKey, patientName, chronicType, riskLevel;
    private String careGapStatus, lastFollowupDate, nextFollowupDate, doctorName;
}
