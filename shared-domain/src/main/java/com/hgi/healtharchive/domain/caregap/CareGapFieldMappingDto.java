package com.hgi.healtharchive.domain.caregap;

import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapFieldMappingDto {
    private Long id;
    private String fieldKey;
    private String sourceType;
    private String displayName;
    private String unit;
    private String description;

    public static CareGapFieldMappingDto from(CareGapFieldMapping e) {
        return CareGapFieldMappingDto.builder()
            .id(e.getId()).fieldKey(e.getFieldKey()).sourceType(e.getSourceType())
            .displayName(e.getDisplayName()).unit(e.getUnit()).description(e.getDescription())
            .build();
    }
}
