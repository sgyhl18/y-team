package com.hgi.healtharchive.domain.ltc;

import lombok.Data;

@Data
public class LtcDispatchOrderDto {
    private String id, personaKey, patientName, serviceType;
    private String serviceDate, caregiverName, status, notes;
}
