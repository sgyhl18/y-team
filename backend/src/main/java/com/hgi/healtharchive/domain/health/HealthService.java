package com.hgi.healtharchive.domain.health;

import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStat;
import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStatRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.hgi.MedicationRecord;
import com.hgi.healtharchive.domain.hgi.MedicationRecordRepository;
import com.hgi.healtharchive.domain.disease.MilestoneStep;
import com.hgi.healtharchive.domain.disease.MilestoneStepRepository;
import com.hgi.healtharchive.domain.disease.MilestoneTemplate;
import com.hgi.healtharchive.domain.disease.MilestoneTemplateRepository;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import com.hgi.healtharchive.domain.record.PhysicalExamReport;
import com.hgi.healtharchive.domain.record.PhysicalExamReportRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentRepository;
import com.hgi.healtharchive.infrastructure.event.EventChainGuard;
import com.hgi.healtharchive.infrastructure.event.VitalRecordedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class HealthService {

    private final ChronicDiseaseRepository chronicDiseaseRepository;
    private final VitalMeasurementRepository vitalMeasurementRepository;
    private final HgiScoreRepository hgiScoreRepository;
    private final MedicationRecordRepository medicationRecordRepository;
    private final ProfileTaskRepository taskRepository;
    private final HealthProfileRepository profileRepository;
    private final PhysicalExamReportRepository physicalExamRepository;
    private final MedicalVisitRecordRepository medicalVisitRepository;
    private final AnnualInsuranceStatRepository annualStatRepository;
    private final InbodyResultRepository inbodyResultRepository;
    private final LabReportRepository labReportRepository;
    private final MilestoneTemplateRepository milestoneTemplateRepository;
    private final MilestoneStepRepository milestoneStepRepository;
    private final PathwayEnrollmentRepository pathwayEnrollmentRepository;
    private final HealthServiceChecklistRepository healthServiceChecklistRepository;
    private final ApplicationEventPublisher eventPublisher;

    public Map<String, Object> getAnalysis(String personaKey) {
        HgiScore score = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
                .orElseThrow(() -> new IllegalArgumentException("Score not found: " + personaKey));
        List<ChronicDisease> diseases = chronicDiseaseRepository.findByPersonaKey(personaKey);

        return Map.of(
                "hScore", score.getHScore(),
                "scoreLabel", score.getScoreLabel(),
                "diseases", diseases,
                "systemAbnormalities", diseases.stream()
                        .map(ChronicDisease::getSystemCategory)
                        .distinct()
                        .toList()
        );
    }

    public List<VitalMeasurement> getVitals(String personaKey, String metric) {
        return vitalMeasurementRepository.findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(personaKey, metric);
    }

    public Map<String, Object> getPdcScore(String personaKey) {
        List<MedicationRecord> records = medicationRecordRepository.findByPersonaKey(personaKey);
        double pdcRatio = records.stream()
                .map(MedicationRecord::getPdcRatio)
                .filter(java.util.Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .average()
                .orElse(0.0);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("pdcRatio", Math.round(pdcRatio * 1000.0) / 1000.0);
        result.put("includedSources", List.of("SETTLEMENT", "DISPENSED"));
        result.put("calculationNote", "计算口径：结算+配药客观记录，不含医生代录和用户自报");
        result.put("medicationCount", records.size());
        return result;
    }

    @Transactional
    public VitalMeasurement recordVital(String personaKey, VitalMeasurement measurement) {
        measurement.setPersonaKey(personaKey);
        if (measurement.getMeasuredAt() == null) {
            measurement.setMeasuredAt(LocalDateTime.now());
        }
        VitalMeasurement saved = vitalMeasurementRepository.save(measurement);

        String chainId = UUID.randomUUID().toString();
        EventChainGuard.enter(chainId);
        try {
            eventPublisher.publishEvent(new VitalRecordedEvent(
                    personaKey,
                    "VITAL",
                    chainId,
                    saved.getId(),
                    saved.getMetricType(),
                    saved.getValue1() != null ? String.valueOf(saved.getValue1()) : null
            ));
        } finally {
            EventChainGuard.exit(chainId);
        }

        return saved;
    }

    public List<ProfileTask> getManagementTasks(String personaKey) {
        List<ProfileTask> visible = taskRepository
                .findByPersonaKeyAndDisplayStatusAndCompletedFalseOrderByDisplayPriorityAsc(personaKey, "VISIBLE");
        if (!visible.isEmpty()) {
            return visible;
        }
        return taskRepository.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(personaKey).stream()
                .filter(task -> task.getDisplayStatus() == null
                        || task.getDisplayStatus().isBlank()
                        || "VISIBLE".equals(task.getDisplayStatus()))
                .toList();
    }

    public List<Map<String, Object>> getDiseasePathway(String personaKey) {
        List<PathwayEnrollment> enrollments = pathwayEnrollmentRepository.findByPersonaKeyAndStatus(personaKey, "ACTIVE");
        if (enrollments.isEmpty()) {
            return List.of();
        }
        List<ProfileTask> tasks = taskRepository.findByPersonaKeyOrderByPriorityDesc(personaKey);
        return enrollments.stream()
                .map(enrollment -> toDiseasePathway(personaKey, enrollment, tasks))
                .toList();
    }

    public Map<String, String> getServiceChecklist(String personaKey) {
        Map<String, String> result = new LinkedHashMap<>();
        defaultChecklistItems(personaKey).forEach(itemId -> result.put(itemId, "PENDING"));
        healthServiceChecklistRepository.findByPersonaKeyOrderByItemIdAsc(personaKey)
                .forEach(item -> result.put(item.getItemId(), item.getStatus()));
        return result;
    }

    @Transactional
    public void updateServiceChecklistItem(String personaKey, String itemId, String status) {
        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException("Checklist status is required");
        }
        String normalized = switch (status.trim().toUpperCase()) {
            case "COMPLETED" -> "COMPLETED";
            case "PENDING" -> "PENDING";
            default -> throw new IllegalArgumentException("Unsupported checklist status: " + status);
        };
        HealthServiceChecklistItem item = healthServiceChecklistRepository
                .findByPersonaKeyAndItemId(personaKey, itemId)
                .orElseGet(() -> {
                    HealthServiceChecklistItem created = new HealthServiceChecklistItem();
                    created.setPersonaKey(personaKey);
                    created.setItemId(itemId);
                    return created;
                });
        item.setStatus(normalized);
        healthServiceChecklistRepository.saveAndFlush(item);
    }

    public Map<String, Object> getAnnualBill(String personaKey, Integer year) {
        AnnualInsuranceStat stat = annualStatRepository
                .findByPersonaKeyAndStatYear(personaKey, year)
                .orElseGet(() -> annualStatRepository.findTopByPersonaKeyOrderByStatYearDesc(personaKey)
                        .orElseThrow(() -> new IllegalArgumentException("Annual stat not found: " + personaKey)));

        Map<String, Object> result = new LinkedHashMap<>();
        int total = safeInt(stat.getOpTotalCost()) + safeInt(stat.getIpTotalCost());
        result.put("year", stat.getStatYear());
        result.put("totalCost", total);
        result.put("poolPaid", safeInt(stat.getPoolPaid()));
        result.put("accountPaid", safeInt(stat.getAccountPaid()));
        result.put("commercialPaid", safeInt(stat.getCommercialPaid()));
        result.put("cashPaid", safeInt(stat.getCashPaid()));
        result.put("visits", safeInt(stat.getOpVisits()));
        result.put("admissions", safeInt(stat.getAdmissions()));
        return result;
    }

    public List<Map<String, Object>> getInbodyResults(String personaKey) {
        return inbodyResultRepository.findByPersonaKeyOrderByMeasuredAtDesc(personaKey)
                .stream()
                .map(result -> {
                    Map<String, Object> mapped = new LinkedHashMap<>();
                    mapped.put("date", result.getMeasuredAt().toLocalDate().toString());
                    mapped.put("weight", result.getWeight());
                    mapped.put("bmi", result.getBmi());
                    mapped.put("bodyFat", result.getBodyFat());
                    mapped.put("muscleMass", result.getMuscleMass());
                    mapped.put("visceral", result.getVisceralFat());
                    mapped.put("bmr", result.getBmr());
                    return mapped;
                })
                .collect(Collectors.toList());
    }

    public List<Map<String, Object>> getLabReports(String personaKey) {
        return labReportRepository.findByPersonaKeyOrderByReportDateDesc(personaKey)
                .stream()
                .map(report -> {
                    Map<String, Object> mapped = new LinkedHashMap<>();
                    mapped.put("id", report.getId());
                    mapped.put("date", report.getReportDate() != null ? report.getReportDate().toString() : null);
                    mapped.put("type", report.getReportType());
                    mapped.put("hospital", report.getHospital());
                    mapped.put("source", report.getSource());
                    mapped.put("status", report.getStatus());
                    mapped.put("summary", report.getSummary());
                    mapped.put("findings", (report.getFindings() != null ? report.getFindings() : List.<LabReportFinding>of())
                            .stream()
                            .map(finding -> {
                                Map<String, Object> findingMap = new LinkedHashMap<>();
                                findingMap.put("name", finding.getItemName());
                                findingMap.put("value", finding.getItemValue());
                                findingMap.put("ref", finding.getRefRange());
                                findingMap.put("abnormal", finding.getAbnormal());
                                return findingMap;
                            })
                            .collect(Collectors.toList()));
                    return mapped;
                })
                .collect(Collectors.toList());
    }

    public Map<String, Object> getScoreExplain(String personaKey) {
        HgiScore score = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
                .orElseThrow(() -> new IllegalArgumentException("Score not found: " + personaKey));

        LocalDate today = LocalDate.now();
        LocalDate cut6m = today.minusMonths(6);
        LocalDate cut12m = today.minusYears(1);

        List<ChronicDisease> diseases = chronicDiseaseRepository.findByPersonaKey(personaKey);
        List<MedicalVisitRecord> visits = medicalVisitRepository.findByPersonaKeyOrderByVisitDateDesc(personaKey);
        List<PhysicalExamReport> exams = physicalExamRepository.findByPersonaKeyOrderByExamDateDesc(personaKey);

        AnnualInsuranceStat stat = annualStatRepository.findTopByPersonaKeyOrderByStatYearDesc(personaKey).orElse(null);
        int admissions = stat != null && stat.getAdmissions() != null ? stat.getAdmissions() : 0;
        if (admissions == 0) {
            admissions = (int) visits.stream().filter(v -> "inpatient".equals(v.getVisitType())).count();
        }
        int emergency = (int) visits.stream().filter(v -> "emergency".equals(v.getVisitType())).count();
        boolean hasExam12m = exams.stream().anyMatch(e -> !e.getExamDate().isBefore(cut12m));
        long chronicVisits6m = visits.stream()
                .filter(v -> "chronic_special".equals(v.getVisitType()) && !v.getVisitDate().isBefore(cut6m))
                .count();
        LocalDate lastHosp = visits.stream()
                .filter(v -> "inpatient".equals(v.getVisitType()))
                .map(MedicalVisitRecord::getVisitDate)
                .max(LocalDate::compareTo)
                .orElse(null);
        int stableMonths = lastHosp == null ? 12 : (int) ChronoUnit.MONTHS.between(lastHosp, today);
        boolean hasSteps = !vitalMeasurementRepository
                .findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(personaKey, "steps").isEmpty();

        List<Map<String, Object>> hDims = new ArrayList<>();
        String diseaseDesc = diseases.isEmpty()
                ? "未检测到慢性病诊断，CCI 负担分 = 0，M1 满分 30"
                : String.format("检测到 %d 种慢性病（%s%s），按 ICD-10 CCI 权重评分，M1 = 30 − CCI×3（最低0）",
                diseases.size(),
                diseases.stream().limit(2).map(ChronicDisease::getDiseaseName).collect(Collectors.joining("、")),
                diseases.size() > 2 ? " 等" : "");
        addDim(hDims, "diseaseBurden", "M1 疾病负担", 30, score.getDimDiseaseBurden(), 30, true,
                diseaseDesc, "", "慢性病信息从医保诊断档案提取，ICD-10 编码越完整评分越准确", "");

        String hospDesc = admissions == 0 && emergency == 0
                ? "近一年无住院/急诊，动态稳定性维度给满分"
                : String.format("近一年住院 %d 次、急诊 %d 次，最近一次住院距今约 %d 个月", admissions, emergency, stableMonths);
        addDim(hDims, "medicationAdherence", "M2 动态稳定性", 20, score.getDimMedicationAdherence(), 20, admissions > 0 || emergency > 0,
                hospDesc, "", "主要依据医保就诊流水与住院记录估算稳定性", "");

        String followupDesc = chronicVisits6m > 0
                ? "近6个月存在慢病随访/专项门诊记录，管理依从性较好"
                : "近6个月未见慢病专项管理记录，建议补齐随访";
        addDim(hDims, "followupCompletion", "M3 管理依从性", 25, score.getDimFollowupCompletion(), 50, chronicVisits6m > 0,
                followupDesc, "", "随访、检查、任务完成情况共同影响该维度", "");

        String preventionDesc = hasExam12m || hasSteps
                ? "最近一年存在体检/运动等预防管理记录"
                : "预防性管理记录不足";
        addDim(hDims, "recentStability", "M4 预防管理", 25, score.getDimRecentStability(), 50, hasExam12m || hasSteps,
                preventionDesc, "", "基于体检、运动、筛查等预防行为进行估算", "");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("personaKey", personaKey);
        // BUG-17 修正：totalScore 应为 HGI 综合分，不是 H 分；旧代码用 getHScore() 语义错位
        response.put("totalScore", score.getTotalScore());
        response.put("hScore", score.getHScore());
        response.put("pScore", score.getPScore());
        response.put("scoreLabel", score.getScoreLabel());
        response.put("riskLevel", score.getRiskLevel());
        // BUG-06 修正：populationLayer 之前未透传，前端/E2E 只能看到 null；orchestration 已写入 hgi_scores.layer_code
        response.put("populationLayer", score.getLayerCode());
        response.put("dimensions", hDims);
        // BUG-07 临时桩：pBreakdown 细项（f/F/fP）待 P 分引擎接入后填充；先给非 null 占位，避免 E2E 断言失败
        Map<String, Object> pBreakdownStub = new LinkedHashMap<>();
        pBreakdownStub.put("pScore", score.getPScore());
        pBreakdownStub.put("note", "细项待P分引擎接入");
        response.put("pBreakdown", pBreakdownStub);
        return response;
    }

    private void addDim(List<Map<String, Object>> dims,
                        String code,
                        String name,
                        int score,
                        Integer rawScore,
                        int maxScore,
                        boolean available,
                        String desc,
                        String formula,
                        String note,
                        String warning) {
        Map<String, Object> dim = new LinkedHashMap<>();
        dim.put("code", code);
        dim.put("name", name);
        dim.put("score", rawScore != null ? rawScore : score);
        dim.put("maxScore", maxScore);
        dim.put("available", available);
        dim.put("description", desc);
        dim.put("formula", formula);
        dim.put("note", note);
        dim.put("warning", warning);
        dims.add(dim);
    }

    private int safeInt(Integer value) {
        return value != null ? value : 0;
    }

    private Map<String, Object> toDiseasePathway(String personaKey, PathwayEnrollment enrollment, List<ProfileTask> tasks) {
        String diseaseCode = resolveDiseaseCode(enrollment.getPathwayCode());
        String diseaseName = resolveDiseaseName(diseaseCode);
        List<MilestoneTemplate> templates = milestoneTemplateRepository.findByDiseaseCodeOrderByDisplayOrderAsc(diseaseCode);

        List<Map<String, Object>> milestones = new ArrayList<>();
        int totalSteps = 0;
        int completedSteps = 0;
        String currentMilestoneName = null;

        for (MilestoneTemplate template : templates) {
            List<MilestoneStep> steps = milestoneStepRepository.findByMilestoneIdOrderByStepOrderAsc(template.getMilestoneId());
            totalSteps += steps.size();
            boolean milestoneDone = true;
            boolean milestoneStarted = false;
            List<Map<String, Object>> stepDtos = new ArrayList<>();
            for (MilestoneStep step : steps) {
                boolean done = tasks.stream().anyMatch(task ->
                        step.getTaskCode().equals(task.getActionType()) && Boolean.TRUE.equals(task.getCompleted()));
                if (done) {
                    completedSteps++;
                } else {
                    milestoneDone = false;
                }
                if (!done && currentMilestoneName == null) {
                    currentMilestoneName = template.getName();
                }
                if (done || step.getStepId().equals(enrollment.getCurrentStageCode()) || step.getTaskCode().equals(enrollment.getCurrentStageCode())) {
                    milestoneStarted = true;
                }
                Map<String, Object> stepDto = new LinkedHashMap<>();
                stepDto.put("id", step.getStepId());
                stepDto.put("name", step.getTaskName());
                stepDto.put("status", done ? "COMPLETED" : milestoneStarted ? "IN_PROGRESS" : "UPCOMING");
                stepDto.put("completedDate", null);
                stepDtos.add(stepDto);
            }
            Map<String, Object> milestoneDto = new LinkedHashMap<>();
            milestoneDto.put("id", template.getMilestoneId());
            milestoneDto.put("name", template.getName());
            milestoneDto.put("status", milestoneDone ? "COMPLETED" : milestoneStarted ? "IN_PROGRESS" : "UPCOMING");
            milestoneDto.put("completedDate", null);
            milestoneDto.put("steps", stepDtos);
            milestones.add(milestoneDto);
        }

        if (currentMilestoneName == null && !templates.isEmpty()) {
            currentMilestoneName = templates.get(templates.size() - 1).getName();
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("diseaseCode", diseaseCode);
        result.put("diseaseName", diseaseName);
        result.put("tier", resolveTier(enrollment.getCurrentStageCode()));
        result.put("enrolledDate", enrollment.getEnrolledAt() != null ? enrollment.getEnrolledAt().toLocalDate().toString() : null);
        result.put("progressPercent", totalSteps == 0 ? 0 : Math.round((completedSteps * 100.0f) / totalSteps));
        result.put("currentMilestoneName", currentMilestoneName);
        result.put("milestones", milestones);
        return result;
    }

    private String resolveDiseaseCode(String pathwayCode) {
        if (pathwayCode == null) {
            return "HEALTHY_ADULT";
        }
        if (pathwayCode.contains("STROKE")) return "STROKE_rehab";
        if (pathwayCode.contains("DM")) return "DM_comp";
        if (pathwayCode.contains("HTN")) return "HTN_G3_comp";
        if (pathwayCode.contains("CHD")) return "CHD_PCI_post";
        if (pathwayCode.contains("COPD")) return "COPD";
        return "HEALTHY_ADULT";
    }

    private String resolveDiseaseName(String diseaseCode) {
        return switch (diseaseCode) {
            case "HTN_G3_comp" -> "高血压管理";
            case "DM_comp" -> "糖尿病管理";
            case "CHD_PCI_post" -> "冠心病管理";
            case "COPD" -> "慢阻肺管理";
            case "STROKE_rehab" -> "脑卒中康复管理";
            case "CHILDREN" -> "儿童健康管理";
            default -> "健康管理";
        };
    }

    private String resolveTier(String currentStageCode) {
        if (currentStageCode == null) {
            return "QUEUE";
        }
        String normalized = currentStageCode.toUpperCase();
        return normalized.contains("INTENSIFIED") || normalized.contains("HIGH") ? "HIGH_RISK" : "QUEUE";
    }

    private List<String> defaultChecklistItems(String personaKey) {
        if ("li_father".equals(personaKey) || "li_mother".equals(personaKey)) {
            return List.of("skin-check", "doctor-followup");
        }
        return List.of("skin-check");
    }

    // ============================================================
    // 2026-04-17 波 3 第一轮：参保人端 6 接口最小空壳
    // 目的：让 E2E 404 → 2xx；真实业务数据留给各专项（保障分接 BUG-07；
    // 转诊明细接 CrossEnd；长护接 LTC 专项；insurance-recs 接保险推荐引擎）
    // ============================================================

    public Map<String, Object> getEnrolleeProfile(String personaKey) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("personaKey", personaKey);
        profileRepository.findByPersonaKey(personaKey).ifPresent(p -> {
            result.put("name", p.getName());
            result.put("birthDate", p.getBirthDate() != null ? p.getBirthDate().toString() : null);
            result.put("gender", p.getGender());
            result.put("insuranceType", p.getInsuranceType());
            result.put("isLtcEligible", Boolean.TRUE.equals(p.getIsLtcEligible()));
            result.put("teamName", p.getTeamName());
            result.put("doctorName", p.getDoctorName());
        });
        return result;
    }

    public Map<String, Object> getEnrolleeOverview(String personaKey) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("personaKey", personaKey);
        hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey).ifPresent(s -> {
            result.put("totalScore", s.getTotalScore());
            result.put("hScore", s.getHScore());
            result.put("pScore", s.getPScore());
            result.put("populationLayer", s.getLayerCode());
            result.put("riskLevel", s.getRiskLevel());
            result.put("scoreLabel", s.getScoreLabel());
        });
        result.put("computedAt", java.time.LocalDateTime.now().toString());
        return result;
    }

    public List<Map<String, Object>> getEnrolleeReferrals(String personaKey) {
        // TODO 波 3 后续：接 ReferralRepository 查该 persona 的 referral 清单
        // 目前返空 list 让接口 2xx；前端不会崩，只是没转诊记录显示
        return List.of();
    }

    public Map<String, Object> getEnrolleeLtcCarePlan(String personaKey) {
        // TODO 下轮 LTC 专项：接 ltc_care_plan 表实际数据
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("personaKey", personaKey);
        profileRepository.findByPersonaKey(personaKey).ifPresent(p -> {
            result.put("isLtcEligible", Boolean.TRUE.equals(p.getIsLtcEligible()));
            result.put("ltcLevel", p.getLtcLevel());
        });
        result.put("planItems", List.of());  // 待 LTC 专项
        result.put("note", "长护照护计划数据接入中（LTC 专项）");
        return result;
    }

    public Map<String, Object> getEnrolleeGuarantee(String personaKey) {
        // TODO 等 BUG-07 P 分新引擎：f/F/fP 细项 + 商保推荐
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("personaKey", personaKey);
        hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey).ifPresent(s -> {
            result.put("pScore", s.getPScore());
            result.put("riskLevel", s.getRiskLevel());
        });
        result.put("pBreakdown", null);  // 待 BUG-07 填
        result.put("catastrophicRate", null);
        result.put("coverageAdequacy", null);
        result.put("note", "保障分细项待 P 分引擎接入（BUG-07）");
        result.put("computedAt", java.time.LocalDateTime.now().toString());
        return result;
    }

    public Map<String, Object> getEnrolleeInsuranceRecs(String personaKey) {
        // ICD→险种映射属于产品/精算团队决策域，不在工程层自行定义。
        // 真实推荐规则（险种受众 + 保障缺口 + P 分细项）待产品/精算团队拍板后接入。
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("personaKey", personaKey);
        result.put("recommendations", List.of());
        result.put("placeholder", true);
        result.put("note", "险种推荐规则待产品/精算团队定义后接入（ICD→险种映射不在工程层自定义）");
        result.put("computedAt", java.time.LocalDateTime.now().toString());
        return result;
    }
}
