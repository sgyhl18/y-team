package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;

@Data
public class LtcRiskHardTriggerDto {
    private String id, conditionText, triggerColor;
    private Integer validityDays;
    private Boolean enabled;
}
