package com.hgi.healtharchive.domain.disease;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminDiseaseService {

    private final DiseaseQueueRepository queueRepo;
    private final MilestoneTemplateRepository milestoneRepo;
    private final MilestoneStepRepository stepRepo;
    private final EvidenceRuleRepository evidenceRepo;
    private final BenefitItemRepository benefitRepo;
    private final RewardStrategyRepository rewardRepo;
    private final BenefitMatrixRepository matrixRepo;
    private final ProfileTaskRepository taskRepository;
    private final ObjectMapper objectMapper;

    // ── 获取所有病种规则手册 ────────────────────────────────────────────────

    public List<DiseaseRulebookDto> getDiseaseRulebooks() {
        // 获取所有病种代码（从队列规则中提取）
        Set<String> diseaseCodes = queueRepo.findAll().stream()
                .map(DiseaseQueue::getDiseaseCode)
                .collect(Collectors.toSet());

        return diseaseCodes.stream()
                .map(this::buildRulebook)
                .collect(Collectors.toList());
    }

    // ── 获取单个病种规则手册 ────────────────────────────────────────────────

    public DiseaseRulebookDto getDiseaseRulebook(String diseaseCode) {
        return buildRulebook(diseaseCode);
    }

    private DiseaseRulebookDto buildRulebook(String diseaseCode) {
        DiseaseRulebookDto dto = new DiseaseRulebookDto();
        dto.setDiseaseCode(diseaseCode);
        dto.setDiseaseName(resolveDiseaseNameCn(diseaseCode));
        dto.setDiseaseNameEn(resolveDiseaseNameEn(diseaseCode));
        dto.setColor(resolveDiseaseColor(diseaseCode));

        // 队列规则
        dto.setQueueRules(queueRepo.findByDiseaseCode(diseaseCode).stream()
                .map(this::toQueueRuleDto)
                .collect(Collectors.toList()));

        // 里程碑模板
        dto.setMilestones(milestoneRepo.findByDiseaseCodeOrderByDisplayOrderAsc(diseaseCode).stream()
                .map(this::toMilestoneDto)
                .collect(Collectors.toList()));

        // 证据规则
        dto.setEvidenceRules(evidenceRepo.findByDiseaseCode(diseaseCode).stream()
                .map(this::toEvidenceRuleDto)
                .collect(Collectors.toList()));

        // 权益项（过滤出该病种相关的）
        dto.setBenefitItems(benefitRepo.findAll().stream()
                .map(this::toBenefitItemDto)
                .collect(Collectors.toList()));

        // 奖励策略（过滤出该病种相关的里程碑）
        Set<String> milestoneIds = dto.getMilestones().stream()
                .map(MilestoneTemplateDto::getMilestoneId)
                .collect(Collectors.toSet());
        dto.setRewardStrategies(rewardRepo.findAll().stream()
                .filter(r -> milestoneIds.contains(r.getMilestoneId()))
                .map(this::toRewardStrategyDto)
                .collect(Collectors.toList()));

        // 权益矩阵
        dto.setBenefitMatrix(matrixRepo.findAll().stream()
                .filter(m -> milestoneIds.contains(m.getMilestoneId()))
                .map(this::toBenefitMatrixDto)
                .collect(Collectors.toList()));

        return dto;
    }

    // ── 获取权益库 ──────────────────────────────────────────────────────

    public List<BenefitItemDto> getBenefitItems() {
        return benefitRepo.findAll().stream()
                .map(this::toBenefitItemDto)
                .collect(Collectors.toList());
    }

    // ── 获取奖励策略 ────────────────────────────────────────────────────

    public List<RewardStrategyDto> getRewardStrategies() {
        return rewardRepo.findAll().stream()
                .map(this::toRewardStrategyDto)
                .collect(Collectors.toList());
    }

    // ── 获取权益矩阵 ────────────────────────────────────────────────────

    public List<BenefitMatrixDto> getBenefitMatrix() {
        return matrixRepo.findAll().stream()
                .map(this::toBenefitMatrixDto)
                .collect(Collectors.toList());
    }

    // ── 保存权益项 ──────────────────────────────────────────────────────

    public BenefitItemDto saveBenefitItem(BenefitItemDto dto) {
        BenefitItem entity = benefitRepo.findByCode(dto.getCode())
                .orElse(new BenefitItem());

        entity.setCode(dto.getCode());
        entity.setName(dto.getName());
        entity.setTier(dto.getTier());
        entity.setCategory(dto.getCategory());
        entity.setValue(dto.getValue());
        entity.setUnit(dto.getUnit());
        entity.setValidDays(dto.getValidDays());
        entity.setEnabled(true);

        return toBenefitItemDto(benefitRepo.save(entity));
    }

    // ── 保存奖励策略 ────────────────────────────────────────────────────

    public RewardStrategyDto saveRewardStrategy(RewardStrategyDto dto) {
        RewardStrategy entity = rewardRepo.findByCode(dto.getCode())
                .orElse(new RewardStrategy());

        entity.setCode(dto.getCode());
        entity.setName(dto.getName());
        entity.setMilestoneId(dto.getMilestoneId());
        entity.setStepId(dto.getStepId());
        entity.setPopulationTier(dto.getPopulationTier());
        entity.setBenefitCodes(toJsonString(dto.getBenefitCodes()));
        entity.setTotalCapValue(dto.getTotalCapValue());
        entity.setEnabled(true);

        return toRewardStrategyDto(rewardRepo.save(entity));
    }

    // ── 更新队列规则 ────────────────────────────────────────────────────

    public DiseaseQueueRuleDto updateDiseaseQueueRule(String ruleCode, DiseaseQueueRuleDto dto) {
        DiseaseQueue entity = queueRepo.findByCode(ruleCode)
                .orElseThrow(() -> new IllegalArgumentException("Queue rule not found: " + ruleCode));

        if (dto.getTargetCount() != null) {
            entity.setTargetCount(dto.getTargetCount());
        }
        if (dto.getIdentificationRules() != null) {
            entity.setIdentificationRules(toJsonString(dto.getIdentificationRules()));
        }
        if (dto.getName() != null) {
            entity.setName(dto.getName());
        }

        return toQueueRuleDto(queueRepo.save(entity));
    }

    // ── 保存里程碑模板 ──────────────────────────────────────────────────

    public MilestoneTemplateDto saveMilestoneTemplate(MilestoneTemplateDto dto) {
        MilestoneTemplate entity = milestoneRepo.findByMilestoneId(dto.getMilestoneId())
                .orElse(new MilestoneTemplate());

        entity.setMilestoneId(dto.getMilestoneId());
        entity.setName(dto.getName());
        entity.setDiseaseCode(dto.getDiseaseCode());
        entity.setTimeWindowDays(dto.getTimeWindowDays());
        entity.setEscalationPolicy(dto.getEscalationPolicy());
        if (entity.getDisplayOrder() == null) entity.setDisplayOrder(0);
        entity.setEnabled(true);

        MilestoneTemplate saved = milestoneRepo.save(entity);
        return toMilestoneDto(saved);
    }

    // ── 保存证据规则 ────────────────────────────────────────────────────

    public EvidenceRuleDto saveEvidenceRule(EvidenceRuleDto dto) {
        EvidenceRule entity = evidenceRepo.findByCode(dto.getCode())
                .orElse(new EvidenceRule());

        entity.setCode(dto.getCode());
        entity.setName(dto.getName());
        entity.setDiseaseCode(dto.getDiseaseCode());
        entity.setSourceType(dto.getSourceType());
        entity.setSourceTable(dto.getSourceTable());
        entity.setSourceField(dto.getSourceField());
        entity.setMatchType(dto.getMatchType());
        entity.setMatchValue(dto.getMatchValue());
        entity.setTimeWindowDays(dto.getTimeWindowDays());
        entity.setEnabled(true);

        return toEvidenceRuleDto(evidenceRepo.save(entity));
    }

    // ── 更新权益项 ──────────────────────────────────────────────────────

    public BenefitItemDto updateBenefitItem(String code, BenefitItemDto dto) {
        BenefitItem entity = benefitRepo.findByCode(code)
                .orElseThrow(() -> new IllegalArgumentException("Benefit item not found: " + code));

        if (dto.getName() != null) entity.setName(dto.getName());
        if (dto.getTier() != null) entity.setTier(dto.getTier());
        if (dto.getCategory() != null) entity.setCategory(dto.getCategory());
        if (dto.getValue() != null) entity.setValue(dto.getValue());
        if (dto.getUnit() != null) entity.setUnit(dto.getUnit());
        if (dto.getValidDays() != null) entity.setValidDays(dto.getValidDays());

        return toBenefitItemDto(benefitRepo.save(entity));
    }

    // ── 更新奖励策略 ────────────────────────────────────────────────────

    public RewardStrategyDto updateRewardStrategy(String code, RewardStrategyDto dto) {
        RewardStrategy entity = rewardRepo.findByCode(code)
                .orElseThrow(() -> new IllegalArgumentException("Reward strategy not found: " + code));

        if (dto.getName() != null) entity.setName(dto.getName());
        if (dto.getMilestoneId() != null) entity.setMilestoneId(dto.getMilestoneId());
        if (dto.getStepId() != null) entity.setStepId(dto.getStepId());
        if (dto.getPopulationTier() != null) entity.setPopulationTier(dto.getPopulationTier());
        if (dto.getBenefitCodes() != null) entity.setBenefitCodes(toJsonString(dto.getBenefitCodes()));
        if (dto.getTotalCapValue() != null) entity.setTotalCapValue(dto.getTotalCapValue());

        return toRewardStrategyDto(rewardRepo.save(entity));
    }

    // ── 获取参保人里程碑进度 ────────────────────────────────────────────

    public List<Map<String, Object>> getMilestoneProgress(String personaKey) {
        List<ProfileTask> tasks = taskRepository.findByPersonaKeyOrderByPriorityDesc(personaKey);
        List<Map<String, Object>> result = new java.util.ArrayList<>();

        // Collect all milestone step IDs from all diseases
        List<MilestoneStep> allSteps = stepRepo.findAll();
        Set<String> stepTaskCodes = allSteps.stream()
                .map(MilestoneStep::getTaskCode)
                .collect(Collectors.toSet());

        // For each step, check if the persona has a matching completed task
        for (MilestoneStep step : allSteps) {
            boolean completed = tasks.stream()
                    .anyMatch(t -> step.getTaskCode().equals(t.getActionType())
                              && Boolean.TRUE.equals(t.getCompleted()));

            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("stepId", step.getStepId());
            entry.put("completed", completed);
            if (completed) {
                tasks.stream()
                    .filter(t -> step.getTaskCode().equals(t.getActionType()) && Boolean.TRUE.equals(t.getCompleted()))
                    .findFirst()
                    .ifPresent(t -> {
                        if (t.getDeadlineTime() != null) {
                            entry.put("completedAt", t.getDeadlineTime().toString());
                        }
                    });
            }
            result.add(entry);
        }
        return result;
    }

    // ── 完成参保人里程碑步骤 ────────────────────────────────────────────

    public void completeMilestoneStep(String personaKey, String stepId) {
        // Find the step definition
        List<MilestoneStep> steps = stepRepo.findAll().stream()
                .filter(s -> s.getStepId().equals(stepId))
                .toList();
        if (steps.isEmpty()) {
            throw new IllegalArgumentException("Step not found: " + stepId);
        }
        MilestoneStep step = steps.get(0);

        // Check if already completed
        List<ProfileTask> existing = taskRepository.findByPersonaKeyOrderByPriorityDesc(personaKey);
        boolean alreadyDone = existing.stream()
                .anyMatch(t -> step.getTaskCode().equals(t.getActionType()) && Boolean.TRUE.equals(t.getCompleted()));
        if (alreadyDone) return;

        // Create a completed profile task
        ProfileTask task = new ProfileTask();
        task.setPersonaKey(personaKey);
        task.setTitle(step.getTaskName());
        task.setDescription("里程碑步骤完成: " + step.getStepId());
        task.setActionType(step.getTaskCode());
        task.setActionLabel("已完成");
        task.setPriority("normal");
        task.setCompleted(true);
        task.setDeadlineTime(java.time.LocalDateTime.now());
        task.setSourceType("milestone");

        taskRepository.save(task);
    }

    // ── 获取参保人权益列表 ──────────────────────────────────────────────

    public List<Map<String, Object>> getPatientBenefits(String personaKey) {
        // Get milestone progress for this persona
        List<Map<String, Object>> progress = getMilestoneProgress(personaKey);
        Set<String> completedStepIds = progress.stream()
                .filter(p -> Boolean.TRUE.equals(p.get("completed")))
                .map(p -> (String) p.get("stepId"))
                .collect(Collectors.toSet());

        // Get all reward strategies and benefit items
        List<RewardStrategy> allRewards = rewardRepo.findByEnabledTrue();
        List<BenefitItem> allBenefits = benefitRepo.findByEnabledTrue();
        Map<String, BenefitItem> benefitMap = allBenefits.stream()
                .collect(Collectors.toMap(BenefitItem::getCode, b -> b, (a, b) -> a));

        List<Map<String, Object>> result = new java.util.ArrayList<>();

        for (RewardStrategy reward : allRewards) {
            boolean earned = completedStepIds.contains(reward.getStepId());
            List<String> benefitCodes = parseJsonStringArray(reward.getBenefitCodes());

            for (String benCode : benefitCodes) {
                BenefitItem ben = benefitMap.get(benCode);
                if (ben == null) continue;

                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("benefitCode", ben.getCode());
                entry.put("benefitName", ben.getName());
                entry.put("status", earned ? "earned" : "pending");
                if (earned) {
                    entry.put("earnedAt", java.time.LocalDate.now().toString());
                }
                result.add(entry);
            }
        }
        return result;
    }

    private List<String> parseJsonStringArray(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new com.fasterxml.jackson.core.type.TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    // ── DTO 转换方法 ────────────────────────────────────────────────────

    private DiseaseQueueRuleDto toQueueRuleDto(DiseaseQueue e) {
        DiseaseQueueRuleDto dto = new DiseaseQueueRuleDto();
        dto.setCode(e.getCode());
        dto.setName(e.getName());
        dto.setDiseaseCode(e.getDiseaseCode());
        dto.setTier(e.getTier());
        dto.setIdentificationRules(parseJson(e.getIdentificationRules()));
        dto.setTargetCount(e.getTargetCount());
        dto.setCurrentCount(e.getCurrentCount());
        dto.setEnrolledCount(e.getEnrolledCount());
        return dto;
    }

    private MilestoneTemplateDto toMilestoneDto(MilestoneTemplate e) {
        MilestoneTemplateDto dto = new MilestoneTemplateDto();
        dto.setMilestoneId(e.getMilestoneId());
        dto.setName(e.getName());
        dto.setDiseaseCode(e.getDiseaseCode());
        dto.setTimeWindowDays(e.getTimeWindowDays());
        dto.setEscalationPolicy(e.getEscalationPolicy());

        // 加载步骤
        dto.setSteps(stepRepo.findByMilestoneIdOrderByStepOrderAsc(e.getMilestoneId()).stream()
                .map(this::toMilestoneStepDto)
                .collect(Collectors.toList()));

        return dto;
    }

    private MilestoneStepDto toMilestoneStepDto(MilestoneStep e) {
        MilestoneStepDto dto = new MilestoneStepDto();
        dto.setStepId(e.getStepId());
        dto.setTaskCode(e.getTaskCode());
        dto.setTaskName(e.getTaskName());
        dto.setEvidenceCode(e.getEvidenceCode());
        dto.setDeadlineDays(e.getDeadlineDays());
        dto.setReminderDays(parseJsonArray(e.getReminderDays()));
        return dto;
    }

    private EvidenceRuleDto toEvidenceRuleDto(EvidenceRule e) {
        EvidenceRuleDto dto = new EvidenceRuleDto();
        dto.setCode(e.getCode());
        dto.setName(e.getName());
        dto.setDiseaseCode(e.getDiseaseCode());
        dto.setSourceType(e.getSourceType());
        dto.setSourceTable(e.getSourceTable());
        dto.setSourceField(e.getSourceField());
        dto.setMatchType(e.getMatchType());
        dto.setMatchValue(e.getMatchValue());
        dto.setTimeWindowDays(e.getTimeWindowDays());
        return dto;
    }

    private BenefitItemDto toBenefitItemDto(BenefitItem e) {
        BenefitItemDto dto = new BenefitItemDto();
        dto.setCode(e.getCode());
        dto.setName(e.getName());
        dto.setTier(e.getTier());
        dto.setCategory(e.getCategory());
        dto.setValue(e.getValue());
        dto.setUnit(e.getUnit());
        dto.setValidDays(e.getValidDays());
        return dto;
    }

    private RewardStrategyDto toRewardStrategyDto(RewardStrategy e) {
        RewardStrategyDto dto = new RewardStrategyDto();
        dto.setCode(e.getCode());
        dto.setName(e.getName());
        dto.setMilestoneId(e.getMilestoneId());
        dto.setStepId(e.getStepId());
        dto.setPopulationTier(e.getPopulationTier());
        dto.setBenefitCodes(parseJsonStringArray(e.getBenefitCodes()));
        dto.setTotalCapValue(e.getTotalCapValue());
        return dto;
    }

    private BenefitMatrixDto toBenefitMatrixDto(BenefitMatrix e) {
        BenefitMatrixDto dto = new BenefitMatrixDto();
        dto.setPopulationTag(e.getPopulationTag());
        dto.setMilestoneId(e.getMilestoneId());
        dto.setStepId(e.getStepId());
        dto.setRewardStrategyCode(e.getRewardStrategyCode());
        dto.setPriority(e.getPriority());
        return dto;
    }

    // ── 辅助方法 ────────────────────────────────────────────────────────

    private String resolveDiseaseNameCn(String code) {
        return switch (code) {
            case "HTN_G3_comp" -> "高血压3级（含并发症）";
            case "DM_comp" -> "糖尿病（含并发症）";
            case "CHD_PCI_post" -> "冠心病PCI术后";
            case "COPD" -> "慢性阻塞性肺疾病";
            case "STROKE_rehab" -> "脑卒中康复期";
            case "HEALTHY_ADULT" -> "健康成人";
            case "CHILDREN" -> "儿童健康";
            default -> code;
        };
    }

    private String resolveDiseaseNameEn(String code) {
        return switch (code) {
            case "HTN_G3_comp" -> "Hypertension Grade 3 with Complications";
            case "DM_comp" -> "Diabetes Mellitus with Complications";
            case "CHD_PCI_post" -> "CHD Post-PCI";
            case "COPD" -> "Chronic Obstructive Pulmonary Disease";
            case "STROKE_rehab" -> "Stroke Rehabilitation";
            case "HEALTHY_ADULT" -> "Healthy Adult";
            case "CHILDREN" -> "Children Health";
            default -> code;
        };
    }

    private String resolveDiseaseColor(String code) {
        return switch (code) {
            case "HTN_G3_comp" -> "red";
            case "DM_comp" -> "orange";
            case "CHD_PCI_post" -> "purple";
            case "COPD" -> "blue";
            case "STROKE_rehab" -> "indigo";
            case "HEALTHY_ADULT" -> "green";
            case "CHILDREN" -> "pink";
            default -> "gray";
        };
    }

    private Object parseJson(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, Object.class);
        } catch (Exception e) {
            return json;
        }
    }

    private List<Integer> parseJsonArray(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<Integer>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private String toJsonString(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }
}
