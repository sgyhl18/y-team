package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;

@Data
public class LtcKpiRuleDto {
    private String id, ruleType, name, description;
    private Integer score, delta;
    private Boolean enabled;
}
