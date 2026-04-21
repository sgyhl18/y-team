package com.hgi.healtharchive.domain.ltc;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class LtcFulfillmentDto {
    private String id, personaKey, serviceDate, serviceType, caregiverName, status;
    private Integer durationHours;
    private BigDecimal fundPaid, personalPaid;
}
