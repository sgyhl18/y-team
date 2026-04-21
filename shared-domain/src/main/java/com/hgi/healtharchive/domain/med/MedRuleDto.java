package com.hgi.healtharchive.domain.med;
import lombok.Data;

@Data
public class MedRuleDto {
    private String ruleId, ruleCode, category, name, description, parametersJson;
    private Boolean active;
}
