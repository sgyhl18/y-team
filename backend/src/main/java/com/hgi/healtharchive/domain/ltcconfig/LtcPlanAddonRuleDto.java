package com.hgi.healtharchive.domain.ltcconfig;

import lombok.Data;

@Data
public class LtcPlanAddonRuleDto {
    private String id, code, name, triggerExpr, evidence;
    private String addsJson, configsJson;
    private Boolean active;
}
