package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;

@Data
public class LtcRiskThresholdConfigDto {
    private Integer redMin, yellowMin, yellowMax;
}
