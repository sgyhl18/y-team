package com.hgi.healtharchive.domain.caregap;

import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapThresholdProfileDto {
    private Long id;
    private String profileCode;
    private String profileName;
    private String thresholdsJson;

    public static CareGapThresholdProfileDto from(CareGapThresholdProfile e) {
        return CareGapThresholdProfileDto.builder()
            .id(e.getId()).profileCode(e.getProfileCode())
            .profileName(e.getProfileName()).thresholdsJson(e.getThresholdsJson())
            .build();
    }
}
