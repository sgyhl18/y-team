package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;

@Data
public class LtcRiskScoreDomainDto {
    private String id, label, domainKey, factorsJson;
    private Integer maxScore;
}
