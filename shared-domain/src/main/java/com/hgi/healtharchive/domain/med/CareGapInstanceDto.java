package com.hgi.healtharchive.domain.med;
import lombok.Data;

@Data
public class CareGapInstanceDto {
    private String id, gapCode, gapName, personaKey, patientName;
    private String dueDate, status, riskLevel, workOrderId;
}
