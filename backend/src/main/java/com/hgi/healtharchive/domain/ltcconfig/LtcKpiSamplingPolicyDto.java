package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;

@Data
public class LtcKpiSamplingPolicyDto {
    private String id, color;
    private Integer rate;
    private Boolean byCreditEnabled, byPayerEnabled;
}
