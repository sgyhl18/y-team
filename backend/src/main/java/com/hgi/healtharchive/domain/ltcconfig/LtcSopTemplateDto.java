package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;

@Data
public class LtcSopTemplateDto {
    private String id, code, name, role, version, updatedAt, stepsJson;
}
