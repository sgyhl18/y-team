package com.hgi.healtharchive.domain.ltc;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class LtcCarePlanItemDto {
    private String id, personaKey, patientName, serviceCode, serviceName;
    private String category, frequency, responsibleRole;
    private Integer monthlyCount;
    private BigDecimal unitCost;
}
