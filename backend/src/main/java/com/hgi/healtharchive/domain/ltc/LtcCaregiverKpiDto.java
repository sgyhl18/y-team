package com.hgi.healtharchive.domain.ltc;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class LtcCaregiverKpiDto {
    private String id, caregiverName, period, status;
    private Integer serviceCount;
    private BigDecimal score, payoutAmount;
}
