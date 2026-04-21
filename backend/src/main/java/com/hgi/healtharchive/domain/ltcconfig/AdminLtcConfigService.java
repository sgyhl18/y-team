package com.hgi.healtharchive.domain.ltcconfig;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminLtcConfigService {

    private final LtcServiceItemRepository serviceItemRepo;
    private final LtcSopTemplateRepository sopTemplateRepo;
    private final LtcRiskHardTriggerRepository hardTriggerRepo;
    private final LtcRiskScoreDomainRepository scoreDomainRepo;
    private final LtcRiskThresholdConfigRepository thresholdRepo;
    private final LtcPlanBaseTemplateRepository planBaseRepo;
    private final LtcPlanAddonRuleRepository planAddonRepo;
    private final LtcKpiRuleRepository kpiRuleRepo;
    private final LtcKpiSamplingPolicyRepository samplingRepo;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private List<String> parseJsonArray(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    // ── Service Items ──────────────────────────────────────────────────────

    public List<LtcServiceItemDto> getServiceItems(String category) {
        List<LtcServiceItem> list = (category != null && !category.isBlank())
                ? serviceItemRepo.findByCategory(category)
                : serviceItemRepo.findAllByOrderByCodeAsc();
        return list.stream().map(s -> {
            LtcServiceItemDto dto = new LtcServiceItemDto();
            dto.setId(String.valueOf(s.getId()));
            dto.setCode(s.getCode());
            dto.setName(s.getName());
            dto.setCategory(s.getCategory());
            dto.setRoles(parseJsonArray(s.getRolesJson()));
            dto.setMinDuration(s.getMinDuration());
            dto.setPayer(s.getPayer());
            dto.setNeedOrder(s.getNeedOrder());
            dto.setNeedConsent(s.getNeedConsent());
            dto.setVersion(s.getVersion());
            dto.setStatus(s.getStatus());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── SOP Templates ──────────────────────────────────────────────────────

    public List<LtcSopTemplateDto> getSopTemplates() {
        return sopTemplateRepo.findAllByOrderByCodeAsc().stream().map(t -> {
            LtcSopTemplateDto dto = new LtcSopTemplateDto();
            dto.setId(String.valueOf(t.getId()));
            dto.setCode(t.getCode());
            dto.setName(t.getName());
            dto.setRole(t.getRole());
            dto.setVersion(t.getVersion());
            dto.setUpdatedAt(t.getUpdatedAt() != null ? t.getUpdatedAt().toString() : null);
            dto.setStepsJson(t.getStepsJson());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── Risk Rules ─────────────────────────────────────────────────────────

    public List<LtcRiskHardTriggerDto> getHardTriggers() {
        return hardTriggerRepo.findAllByOrderByIdAsc().stream().map(t -> {
            LtcRiskHardTriggerDto dto = new LtcRiskHardTriggerDto();
            dto.setId(String.valueOf(t.getId()));
            dto.setConditionText(t.getConditionText());
            dto.setTriggerColor(t.getTriggerColor());
            dto.setValidityDays(t.getValidityDays());
            dto.setEnabled(t.getEnabled());
            return dto;
        }).collect(Collectors.toList());
    }

    public List<LtcRiskScoreDomainDto> getScoreDomains() {
        return scoreDomainRepo.findAllByOrderByIdAsc().stream().map(d -> {
            LtcRiskScoreDomainDto dto = new LtcRiskScoreDomainDto();
            dto.setId(String.valueOf(d.getId()));
            dto.setLabel(d.getLabel());
            dto.setDomainKey(d.getDomainKey());
            dto.setMaxScore(d.getMaxScore());
            dto.setFactorsJson(d.getFactorsJson());
            return dto;
        }).collect(Collectors.toList());
    }

    public LtcRiskThresholdConfigDto getThresholdConfig() {
        return thresholdRepo.findAll().stream().findFirst().map(c -> {
            LtcRiskThresholdConfigDto dto = new LtcRiskThresholdConfigDto();
            dto.setRedMin(c.getRedMin());
            dto.setYellowMin(c.getYellowMin());
            dto.setYellowMax(c.getYellowMax());
            return dto;
        }).orElseGet(() -> {
            LtcRiskThresholdConfigDto dto = new LtcRiskThresholdConfigDto();
            dto.setRedMin(12); dto.setYellowMin(6); dto.setYellowMax(11);
            return dto;
        });
    }

    // ── Plan Templates ─────────────────────────────────────────────────────

    public List<LtcPlanBaseTemplateDto> getPlanBaseTemplates() {
        return planBaseRepo.findAllByOrderByCodeAsc().stream().map(t -> {
            LtcPlanBaseTemplateDto dto = new LtcPlanBaseTemplateDto();
            dto.setId(String.valueOf(t.getId()));
            dto.setCode(t.getCode());
            dto.setName(t.getName());
            dto.setLevelBadge(t.getLevelBadge());
            dto.setModeBadge(t.getModeBadge());
            dto.setCognitiveTag(t.getCognitiveTag());
            dto.setMinFreq(t.getMinFreq());
            dto.setDefaultDuration(t.getDefaultDuration());
            dto.setMandatoryModules(parseJsonArray(t.getMandatoryModules()));
            dto.setNotes(t.getNotes());
            dto.setVersion(t.getVersion());
            dto.setActive(t.getActive());
            return dto;
        }).collect(Collectors.toList());
    }

    public List<LtcPlanAddonRuleDto> getPlanAddonRules() {
        return planAddonRepo.findAllByOrderByCodeAsc().stream().map(r -> {
            LtcPlanAddonRuleDto dto = new LtcPlanAddonRuleDto();
            dto.setId(String.valueOf(r.getId()));
            dto.setCode(r.getCode());
            dto.setName(r.getName());
            dto.setTriggerExpr(r.getTriggerExpr());
            dto.setEvidence(r.getEvidence());
            dto.setAddsJson(r.getAddsJson());
            dto.setConfigsJson(r.getConfigsJson());
            dto.setActive(r.getActive());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── KPI Rules ──────────────────────────────────────────────────────────

    public List<LtcKpiRuleDto> getKpiRules(String ruleType) {
        List<LtcKpiRule> list = (ruleType != null && !ruleType.isBlank())
                ? kpiRuleRepo.findByRuleType(ruleType)
                : kpiRuleRepo.findAllByOrderByRuleTypeAscIdAsc();
        return list.stream().map(r -> {
            LtcKpiRuleDto dto = new LtcKpiRuleDto();
            dto.setId(String.valueOf(r.getId()));
            dto.setRuleType(r.getRuleType());
            dto.setName(r.getName());
            dto.setScore(r.getScore());
            dto.setDelta(r.getDelta());
            dto.setDescription(r.getDescription());
            dto.setEnabled(r.getEnabled());
            return dto;
        }).collect(Collectors.toList());
    }

    public List<LtcKpiSamplingPolicyDto> getSamplingPolicies() {
        return samplingRepo.findAllByOrderByColorAsc().stream().map(p -> {
            LtcKpiSamplingPolicyDto dto = new LtcKpiSamplingPolicyDto();
            dto.setId(String.valueOf(p.getId()));
            dto.setColor(p.getColor());
            dto.setRate(p.getRate());
            dto.setByCreditEnabled(p.getByCreditEnabled());
            dto.setByPayerEnabled(p.getByPayerEnabled());
            return dto;
        }).collect(Collectors.toList());
    }
}
