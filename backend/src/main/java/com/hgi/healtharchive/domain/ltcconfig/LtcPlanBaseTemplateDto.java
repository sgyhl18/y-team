package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;
import java.util.List;

@Data
public class LtcPlanBaseTemplateDto {
    private String id, code, name, levelBadge, modeBadge;
    private String cognitiveTag, minFreq, defaultDuration, notes, version;
    private List<String> mandatoryModules;
    private Boolean active;
}
