package com.hgi.healtharchive.domain.admin;

import lombok.Data;

import java.util.List;

@Data
public class CityConfigUpdateDto {

    private String name;
    private String province;
    private Boolean enabled;
    private List<String> chronicDiseases;
    private List<String> productCatalog;
    private List<InsurancePlanDto> insurance;
    private LtcDto ltc;

    @Data
    public static class InsurancePlanDto {
        private String name;
        private Integer poolingRatio;
        private Integer accountRatio;
        private Integer deductible;
        private Integer maxCap;
    }

    @Data
    public static class LtcDto {
        private List<String> levels;
        private Integer dailyBenefit;
        private Integer agencyFee;
    }
}
