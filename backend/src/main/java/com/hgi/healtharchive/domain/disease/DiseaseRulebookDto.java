package com.hgi.healtharchive.domain.disease;

import lombok.Data;
import java.math.BigDecimal;
import java.util.List;

// DTO classes for Disease Management API responses

@Data
public class DiseaseRulebookDto {
    private String diseaseCode;
    private String diseaseName;
    private String diseaseNameEn;
    private String color;
    private List<DiseaseQueueRuleDto> queueRules;
    private List<MilestoneTemplateDto> milestones;
    private List<EvidenceRuleDto> evidenceRules;
    private List<BenefitItemDto> benefitItems;
    private List<RewardStrategyDto> rewardStrategies;
    private List<BenefitMatrixDto> benefitMatrix;
}

@Data
class DiseaseQueueRuleDto {
    private String code;
    private String name;
    private String diseaseCode;
    private String tier;
    private Object identificationRules; // JSON object
    private Integer targetCount;
    private Integer currentCount;
    private Integer enrolledCount;
}

@Data
class MilestoneTemplateDto {
    private String milestoneId;
    private String name;
    private String diseaseCode;
    private List<MilestoneStepDto> steps;
    private Integer timeWindowDays;
    private String escalationPolicy;
}

@Data
class MilestoneStepDto {
    private String stepId;
    private String taskCode;
    private String taskName;
    private String evidenceCode;
    private Integer deadlineDays;
    private List<Integer> reminderDays; // JSON array
}

@Data
class EvidenceRuleDto {
    private String code;
    private String name;
    private String diseaseCode;
    private String sourceType;
    private String sourceTable;
    private String sourceField;
    private String matchType;
    private String matchValue;
    private Integer timeWindowDays;
}

@Data
class BenefitItemDto {
    private String code;
    private String name;
    private String tier;
    private String category;
    private BigDecimal value;
    private String unit;
    private Integer validDays;
}

@Data
class RewardStrategyDto {
    private String code;
    private String name;
    private String milestoneId;
    private String stepId;
    private String populationTier;
    private List<String> benefitCodes; // JSON array
    private BigDecimal totalCapValue;
}

@Data
class BenefitMatrixDto {
    private String populationTag;
    private String milestoneId;
    private String stepId;
    private String rewardStrategyCode;
    private Integer priority;
}
