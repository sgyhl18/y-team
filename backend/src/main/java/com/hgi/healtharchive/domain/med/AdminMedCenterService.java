package com.hgi.healtharchive.domain.med;

import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.workorder.WorkOrderDto;
import com.hgi.healtharchive.domain.workorder.WorkOrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminMedCenterService {

    private final MedContractRepository contractRepo;
    private final CareGapInstanceRepository careGapRepo;
    private final MedRuleRepository ruleRepo;
    private final MedTeamKpiRepository kpiRepo;
    private final WorkOrderService workOrderService;
    private final HgiScoreRepository hgiScoreRepository;

    // ── 签约台账 ────────────────────────────────────────────────────────────

    public List<MedContractDto> getContracts() {
        return contractRepo.findAllByOrderByContractDateDesc()
                .stream().map(this::toContractDto).collect(Collectors.toList());
    }

    private MedContractDto toContractDto(MedContract c) {
        MedContractDto dto = new MedContractDto();
        dto.setId(String.valueOf(c.getId()));
        dto.setPersonaKey(c.getPersonaKey());
        dto.setPatientName(c.getPatientName());
        dto.setDoctorName(c.getDoctorName());
        dto.setTeamName(c.getTeamName());
        dto.setInsuranceType(c.getInsuranceType());
        dto.setContractDate(c.getContractDate() != null ? c.getContractDate().toString() : null);
        dto.setContractEndDate(c.getContractEndDate() != null ? c.getContractEndDate().toString() : null);
        dto.setStatus(c.getStatus());
        dto.setLastFollowupDate(c.getLastFollowupDate() != null ? c.getLastFollowupDate().toString() : null);
        dto.setNextFollowupDate(c.getNextFollowupDate() != null ? c.getNextFollowupDate().toString() : null);
        dto.setChronicTags(c.getChronicTags());
        return dto;
    }

    // ── 慢病名册 ────────────────────────────────────────────────────────────

    public List<MedChronicPatientDto> getChronicPatients() {
        return contractRepo.findAllByOrderByContractDateDesc().stream()
                .filter(c -> c.getChronicTags() != null && !c.getChronicTags().isEmpty())
                .flatMap(c -> c.getChronicTags().stream()
                        .filter(tag -> !tag.isBlank())
                        .map(tag -> {
                            MedChronicPatientDto dto = new MedChronicPatientDto();
                            dto.setPersonaKey(c.getPersonaKey());
                            dto.setPatientName(c.getPatientName());
                            dto.setChronicType(tag.contains("糖") ? "DM" : "HTN");
                            dto.setRiskLevel(resolveRiskLevel(c.getPersonaKey()));
                            dto.setCareGapStatus(resolveCareGapStatus(c.getPersonaKey()));
                            dto.setLastFollowupDate(c.getLastFollowupDate() != null ? c.getLastFollowupDate().toString() : null);
                            dto.setNextFollowupDate(c.getNextFollowupDate() != null ? c.getNextFollowupDate().toString() : null);
                            dto.setDoctorName(c.getDoctorName());
                            return dto;
                        }))
                .collect(Collectors.toList());
    }

    private String resolveRiskLevel(String personaKey) {
        return hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
                .map(score -> score.getRiskLevel() != null && !score.getRiskLevel().isBlank()
                        ? score.getRiskLevel()
                        : "R2")
                .orElse("R2");
    }

    private String resolveCareGapStatus(String personaKey) {
        long overdue = careGapRepo.findByStatus("overdue").stream()
                .filter(g -> g.getPersonaKey().equals(personaKey)).count();
        long warning = careGapRepo.findByStatus("warning").stream()
                .filter(g -> g.getPersonaKey().equals(personaKey)).count();
        if (overdue > 0) return "overdue";
        if (warning > 0) return "warning";
        return "normal";
    }

    // ── 医疗工单（复用 WorkOrderService，已处理枚举转换和 DTO 构建）──────────

    public List<WorkOrderDto> getMedWorkOrders(String type) {
        return workOrderService.getAll(type, null);
    }

    // ── Care Gap ─────────────────────────────────────────────────────────────

    public CareGapSummaryDto getCareGapSummary() {
        List<CareGapInstance> all = careGapRepo.findAllByOrderByDueDateAsc();
        long overdue = careGapRepo.countByStatus("overdue");
        long warning = careGapRepo.countByStatus("warning");
        long closed  = all.stream().filter(g -> g.getWorkOrderId() != null).count();
        int closeRate = all.isEmpty() ? 0 : (int) Math.round(closed * 100.0 / all.size());

        CareGapSummaryDto dto = new CareGapSummaryDto();
        dto.setOverallRate(closeRate);
        dto.setTotalInstances(all.size());
        dto.setOverdueInstances((int) overdue);
        dto.setWarningInstances((int) warning);
        dto.setMetrics(List.of(
            new CareGapSummaryDto.Metric("随访覆盖率",   88, 85, "%"),
            new CareGapSummaryDto.Metric("CareGap关闭率", closeRate, 75, "%"),
            new CareGapSummaryDto.Metric("逾期实例",      (int) overdue, 0, "个"),
            new CareGapSummaryDto.Metric("预警实例",      (int) warning, 0, "个")
        ));
        return dto;
    }

    public List<CareGapInstanceDto> getCareGapInstances(String status) {
        List<CareGapInstance> list = (status != null && !status.isBlank())
                ? careGapRepo.findByStatus(status)
                : careGapRepo.findAllByOrderByDueDateAsc();
        return list.stream().map(this::toCareGapDto).collect(Collectors.toList());
    }

    private CareGapInstanceDto toCareGapDto(CareGapInstance g) {
        CareGapInstanceDto dto = new CareGapInstanceDto();
        dto.setId(String.valueOf(g.getId()));
        dto.setGapCode(g.getGapCode());
        dto.setGapName(g.getGapName());
        dto.setPersonaKey(g.getPersonaKey());
        dto.setPatientName(g.getPatientName());
        dto.setDueDate(g.getDueDate().toString());
        dto.setStatus(g.getStatus());
        dto.setRiskLevel(g.getRiskLevel());
        dto.setWorkOrderId(g.getWorkOrderId());
        return dto;
    }

    // ── KPI 统计 ─────────────────────────────────────────────────────────────

    public List<MedKpiTeamStatDto> getKpiTeams() {
        String latestPeriod = "2026-02";
        List<MedTeamKpi> kpis = kpiRepo.findByPeriodOrderByTeamNameAsc(latestPeriod);

        Map<String, List<MedTeamKpi>> byTeam = new LinkedHashMap<>();
        for (MedTeamKpi k : kpis) {
            byTeam.computeIfAbsent(k.getTeamName(), t -> new ArrayList<>()).add(k);
        }

        return byTeam.entrySet().stream().map(e -> {
            MedKpiTeamStatDto dto = new MedKpiTeamStatDto();
            dto.setTeamName(e.getKey());
            dto.setPeriod(latestPeriod);
            dto.setMetrics(e.getValue().stream().map(k -> {
                MedKpiTeamStatDto.Metric m = new MedKpiTeamStatDto.Metric();
                m.setKey(k.getMetricKey());
                m.setLabel(k.getMetricLabel());
                m.setValue(k.getMetricValue());
                m.setTarget(k.getTargetValue());
                m.setUnit(k.getUnit());
                return m;
            }).collect(Collectors.toList()));
            return dto;
        }).collect(Collectors.toList());
    }

    // ── 医疗规则 ─────────────────────────────────────────────────────────────

    public List<MedRuleDto> getRules() {
        return ruleRepo.findAllByOrderByCategoryAscRuleCodeAsc()
                .stream().map(this::toRuleDto).collect(Collectors.toList());
    }

    private MedRuleDto toRuleDto(MedRule r) {
        MedRuleDto dto = new MedRuleDto();
        dto.setRuleId(String.valueOf(r.getId()));
        dto.setRuleCode(r.getRuleCode());
        dto.setCategory(r.getCategory());
        dto.setName(r.getName());
        dto.setDescription(r.getDescription());
        dto.setActive(r.getActive());
        dto.setParametersJson(r.getParametersJson());
        return dto;
    }
}
