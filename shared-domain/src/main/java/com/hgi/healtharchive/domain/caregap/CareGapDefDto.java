package com.hgi.healtharchive.domain.caregap;

import lombok.*;
import java.math.BigDecimal;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapDefDto {
    private Long id;
    private String gapCode;
    private String gapName;
    private String gapType;
    private String diseaseCategory;
    private String scheduleMode;
    private String scheduleJson;
    private String eligibilityJson;
    private String closeConditionsJson;
    private String autoActionsJson;
    private BigDecimal kpiContribution;
    private String thresholdProfileCode;
    private Boolean enabled;
    private Integer version;
    private String gapTier;
    private String evidenceMode;
    private Integer evidenceValidityDays;
    private String bundleGroupCode;
    private String triggerMode;
    private Boolean orchestrationOnly;
    private Boolean includeInDenominator;
    private Boolean deprecated;
    private String triggerConditionsJson;
    private Boolean waiverAllowed;

    public static CareGapDefDto from(CareGapDef e) {
        return CareGapDefDto.builder()
            .id(e.getId()).gapCode(e.getGapCode()).gapName(e.getGapName())
            .gapType(e.getGapType()).diseaseCategory(e.getDiseaseCategory())
            .scheduleMode(e.getScheduleMode()).scheduleJson(e.getScheduleJson())
            .eligibilityJson(e.getEligibilityJson())
            .closeConditionsJson(e.getCloseConditionsJson())
            .autoActionsJson(e.getAutoActionsJson())
            .kpiContribution(e.getKpiContribution())
            .thresholdProfileCode(e.getThresholdProfileCode())
            .enabled(e.getEnabled()).version(e.getVersion())
            .gapTier(e.getGapTier())
            .evidenceMode(e.getEvidenceMode())
            .evidenceValidityDays(e.getEvidenceValidityDays())
            .bundleGroupCode(e.getBundleGroupCode())
            .triggerMode(e.getTriggerMode())
            .orchestrationOnly(e.getOrchestrationOnly())
            .includeInDenominator(e.getIncludeInDenominator())
            .deprecated(e.getDeprecated())
            .triggerConditionsJson(e.getTriggerConditionsJson())
            .waiverAllowed(e.getWaiverAllowed())
            .build();
    }
}
