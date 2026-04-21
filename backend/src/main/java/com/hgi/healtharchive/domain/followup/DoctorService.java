package com.hgi.healtharchive.domain.followup;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.common.PersonaWhitelist;
import com.hgi.healtharchive.domain.admin.CareWorkerRepository;
import com.hgi.healtharchive.domain.admin.DoctorProfileRepository;
import com.hgi.healtharchive.domain.admin.PharmacistRepository;
import com.hgi.healtharchive.domain.admin.SupervisingDoctorRepository;
import com.hgi.healtharchive.domain.admin.TeamComposition;
import com.hgi.healtharchive.domain.admin.TeamCompositionRepository;
import com.hgi.healtharchive.domain.caregap.CareGapActionService;
import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.MedicationRecordRepository;
import com.hgi.healtharchive.domain.ltc.LtcRiskAssessmentRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import com.hgi.healtharchive.domain.resident.ResidentSettlementRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DoctorService {

    private final FollowupTaskRepository followupTaskRepository;
    private final FollowupRuleRepository followupRuleRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final ChronicDiseaseRepository chronicDiseaseRepository;
    private final ResidentSettlementRepository residentSettlementRepository;
    private final VitalMeasurementRepository vitalMeasurementRepository;
    private final MedicalVisitRecordRepository medicalVisitRecordRepository;
    private final MedicationRecordRepository medicationRecordRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final TeamCompositionRepository teamCompositionRepository;
    private final PharmacistRepository pharmacistRepository;
    private final SupervisingDoctorRepository supervisingDoctorRepository;
    private final CareWorkerRepository careWorkerRepository;
    private final DoctorSettlementRepository doctorSettlementRepository;
    private final DoctorQualityScoreRepository doctorQualityScoreRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final LtcRiskAssessmentRepository ltcRiskAssessmentRepository;
    private final ObjectMapper objectMapper;
    private final CareGapActionService careGapActionService;
    private final ReminderDeliveryLogRepository reminderDeliveryLogRepository;

    public Map<String, Object> getStats(String doctorKey) {
        LocalDate today = LocalDate.now();
        long todayPending = followupTaskRepository.countByDoctorKeyAndDueDateAndStatus(doctorKey, today, "pending");
        // BUG #3 OVERDUE-STAT 修复（2026-04-18）：TaskReminderService:81 会把过期 pending 任务
        // Scheduler 改为 status="overdue"，原 filter 漏转换后的值
        long overdue = followupTaskRepository.countByDoctorKeyAndDueDateBeforeAndStatusIn(
                doctorKey, today, List.of("pending", "called", "overdue"));
        long completed = followupTaskRepository.countByDoctorKeyAndStatus(doctorKey, "completed");

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("todayPending", todayPending);
        stats.put("overdue", overdue);
        stats.put("completed", completed);
        return stats;
    }

    public List<Map<String, Object>> getTasks(String doctorKey, String status) {
        List<FollowupTask> tasks = (status != null && !status.isBlank())
                ? followupTaskRepository.findByDoctorKeyAndStatusOrderByDueDateAsc(doctorKey, status)
                : followupTaskRepository.findByDoctorKeyOrderByDueDateAsc(doctorKey);

        return tasks.stream().map(t -> {
            Map<String, Object> m = new LinkedHashMap<>();
            boolean overdue = isOverdue(t);
            m.put("id", t.getId());
            m.put("patientKey", t.getPatientKey());
            m.put("diseaseName", t.getDiseaseName());
            m.put("dueDate", t.getDueDate().toString());
            m.put("status", overdue ? "overdue" : t.getStatus());
            m.put("callNote", t.getCallNote());
            m.put("lastVisitDate", t.getLastVisitDate() != null ? t.getLastVisitDate().toString() : null);
            m.put("createdAt", t.getCreatedAt().toString());
            m.put("triggerSource", t.getTriggerSource());
            m.put("isGapTask", "缺口派发".equals(t.getTriggerSource()));
            m.put("gapInstanceId", t.getCareGapInstanceId());
            // enrich patient info
            healthProfileRepository.findByPersonaKey(t.getPatientKey()).ifPresent(p -> {
                m.put("patientName", p.getName());
                m.put("patientPhone", p.getPhone());
                m.put("insuranceType", p.getInsuranceType());
            });
            return m;
        }).collect(Collectors.toList());
    }

    public Page<Map<String, Object>> getTasks(String doctorKey, String status, Pageable pageable) {
        Page<FollowupTask> tasks = (status != null && !status.isBlank())
                ? followupTaskRepository.findByDoctorKeyAndStatusOrderByDueDateAsc(doctorKey, status, pageable)
                : followupTaskRepository.findByDoctorKeyOrderByDueDateAsc(doctorKey, pageable);

        return tasks.map(t -> {
            Map<String, Object> m = new LinkedHashMap<>();
            boolean overdue = isOverdue(t);
            m.put("id", t.getId());
            m.put("patientKey", t.getPatientKey());
            m.put("diseaseName", t.getDiseaseName());
            m.put("dueDate", t.getDueDate().toString());
            m.put("status", overdue ? "overdue" : t.getStatus());
            m.put("callNote", t.getCallNote());
            m.put("lastVisitDate", t.getLastVisitDate() != null ? t.getLastVisitDate().toString() : null);
            m.put("createdAt", t.getCreatedAt().toString());
            m.put("triggerSource", t.getTriggerSource());
            m.put("isGapTask", "缺口派发".equals(t.getTriggerSource()));
            m.put("gapInstanceId", t.getCareGapInstanceId());
            healthProfileRepository.findByPersonaKey(t.getPatientKey()).ifPresent(p -> {
                m.put("patientName", p.getName());
                m.put("patientPhone", p.getPhone());
                m.put("insuranceType", p.getInsuranceType());
            });
            return m;
        });
    }

    public List<com.hgi.healtharchive.domain.caregap.CareGapInstanceDto> getCareGaps(String doctorKey) {
        List<String> personaKeys = healthProfileRepository.findByDoctorKey(doctorKey).stream()
                .map(HealthProfile::getPersonaKey)
                .toList();

        return personaKeys.stream()
                .flatMap(personaKey -> careGapInstanceRepository.findByPersonaKey(personaKey).stream())
                .sorted(Comparator
                        .comparing((CareGapInstance inst) -> !"OVERDUE".equals(inst.getStatus()))
                        .thenComparing(CareGapInstance::getDueDate, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(com.hgi.healtharchive.domain.caregap.CareGapInstanceDto::from)
                .collect(Collectors.toList());
    }

    public Page<com.hgi.healtharchive.domain.caregap.CareGapInstanceDto> getCareGaps(String doctorKey, Pageable pageable) {
        List<String> personaKeys = healthProfileRepository.findByDoctorKey(doctorKey).stream()
                .map(HealthProfile::getPersonaKey)
                .toList();
        if (personaKeys.isEmpty()) {
            return Page.empty(pageable);
        }
        return careGapInstanceRepository.findByPersonaKeyIn(personaKeys, pageable)
                .map(com.hgi.healtharchive.domain.caregap.CareGapInstanceDto::from);
    }

    public Map<String, Object> updateTask(Long id, String status, String callNote) {
        FollowupTask task = followupTaskRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Task not found: " + id));
        if (status != null) task.setStatus(status);
        if (callNote != null) task.setCallNote(callNote);
        if ("completed".equals(status) || "called".equals(status)) {
            task.setLastVisitDate(LocalDate.now());
        }
        followupTaskRepository.save(task);
        Integer closedCount = null;
        if ("completed".equals(status)) {
            closedCount = careGapActionService.reEvaluateGapAfterTaskCompletion(task.getPatientKey());
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", task.getId());
        m.put("status", task.getStatus());
        m.put("callNote", task.getCallNote());
        m.put("closedGapCount", closedCount);
        return m;
    }

    public Map<String, Object> getPatient(String patientKey) {
        Map<String, Object> result = new LinkedHashMap<>();
        healthProfileRepository.findByPersonaKey(patientKey).ifPresent(p -> {
            result.put("personaKey", p.getPersonaKey());
            result.put("name", p.getName());
            result.put("birthDate", p.getBirthDate() != null ? p.getBirthDate().toString() : null);
            result.put("gender", p.getGender());
            result.put("insuranceType", p.getInsuranceType());
            result.put("phone", p.getPhone());
        });
        List<ChronicDisease> diseases = chronicDiseaseRepository.findByPersonaKey(patientKey);
        result.put("diseases", diseases.stream().map(d -> {
            Map<String, Object> dm = new LinkedHashMap<>();
            dm.put("diseaseName", d.getDiseaseName());
            dm.put("icdCode", d.getIcdCode());
            dm.put("severity", d.getSeverity());
            return dm;
        }).collect(Collectors.toList()));
        return result;
    }

    public Map<String, Object> getPatientCosts(String patientKey) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("annualTotal", residentSettlementRepository.sumCashPayLatestYear(patientKey));
        result.put("visits", medicalVisitRecordRepository.findByPersonaKeyOrderByVisitDateDesc(patientKey)
                .stream()
                .limit(10)
                .map(v -> {
                    Map<String, Object> vm = new LinkedHashMap<>();
                    vm.put("id", v.getId());
                    vm.put("visitDate", v.getVisitDate() != null ? v.getVisitDate().toString() : null);
                    vm.put("hospitalName", v.getHospitalName());
                    vm.put("department", v.getDepartment());
                    vm.put("visitType", v.getVisitType());
                    vm.put("totalAmount", v.getTotalCost());
                    vm.put("selfPayAmount", v.getCashPaid());
                    vm.put("reimbursedAmount", v.getPoolPaid());
                    vm.put("diagnosisName", v.getDiagnosis());
                    return vm;
                })
                .collect(Collectors.toList()));
        return result;
    }

    public List<Map<String, Object>> getPatientMeds(String patientKey) {
        return medicationRecordRepository.findByPersonaKey(patientKey).stream()
                .map(m -> {
                    Map<String, Object> vm = new LinkedHashMap<>();
                    vm.put("id", m.getId());
                    vm.put("drugName", m.getDiseaseName());
                    vm.put("dosage", "PDC " + Math.round((m.getPdcRatio() != null ? m.getPdcRatio() : 0.0) * 100) + "%");
                    vm.put("frequency", Boolean.TRUE.equals(m.getIsMandatory()) ? "必服" : "建议");
                    vm.put("startDate", null);
                    vm.put("source", "SETTLEMENT");
                    vm.put("sourceLabel", "结算");
                    vm.put("includedInPdc", true);
                    vm.put("category", m.getDiseaseName());
                    vm.put("icdCode", m.getIcdCode());
                    vm.put("pdcRatio", m.getPdcRatio());
                    return vm;
                })
                .collect(Collectors.toList());
    }

    public List<Map<String, Object>> getRules() {
        return followupRuleRepository.findByEnabledTrue().stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId());
            m.put("diseaseName", r.getDiseaseName());
            m.put("diseaseIcd", r.getDiseaseIcd());
            m.put("frequencyDays", r.getFrequencyDays());
            m.put("visitType", r.getVisitType());
            m.put("checklistJson", r.getChecklistJson());
            return m;
        }).collect(Collectors.toList());
    }

    public List<Map<String, Object>> getResidentList(String teamName) {
        List<HealthProfile> profiles;
        if (teamName != null && !teamName.isBlank()) {
            profiles = healthProfileRepository.findByTeamName(teamName);
        } else {
            profiles = healthProfileRepository.findAll().stream()
                    .filter(p -> p.getTeamName() != null)
                    .collect(Collectors.toList());
        }
        return profiles.stream().map(this::buildResidentSummary).collect(Collectors.toList());
    }

    public Page<Map<String, Object>> getResidents(String doctorKey, String keyword, Pageable pageable) {
        return healthProfileRepository.searchDoctorResidents(doctorKey, keyword, pageable)
                .map(this::buildResidentSummary);
    }

    public Map<String, Object> getDoctorProfile(String doctorKey) {
        var profile = doctorProfileRepository.findByDoctorKey(doctorKey)
                .orElseThrow(() -> new IllegalArgumentException("Doctor not found: " + doctorKey));
        YearMonth currentMonth = YearMonth.now();
        YearMonth previousMonth = currentMonth.minusMonths(1);
        BigDecimal monthlyIncome = sumSettledAmount(doctorKey, currentMonth.toString());
        BigDecimal previousIncome = sumSettledAmount(doctorKey, previousMonth.toString());
        long totalTasks = followupTaskRepository.countByDoctorKey(doctorKey);
        long completedTasks = followupTaskRepository.countByDoctorKeyAndStatus(doctorKey, "completed");
        long timelyCompleted = followupTaskRepository.countTimelyCompletedByDoctorKey(doctorKey);
        List<DoctorQualityScore> qualityScores = doctorQualityScoreRepository
                .findByDoctorKeyAndPeriodMonthOrderByDimensionAsc(doctorKey, currentMonth.toString());
        int qualityScoreSum = qualityScores.stream().mapToInt(q -> safeInt(q.getScore())).sum();
        int qualityTotalSum = qualityScores.stream().mapToInt(q -> safeInt(q.getTotal())).sum();

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("doctorKey", profile.getDoctorKey());
        m.put("name", profile.getName());
        m.put("title", profile.getTitle());
        m.put("department", profile.getDepartment());
        m.put("specialty", profile.getSpecialty());
        m.put("serviceArea", profile.getServiceArea());
        m.put("bio", profile.getBio());
        m.put("institution", resolveInstitution(profile.getInstitution()));
        m.put("monthlyIncome", monthlyIncome.doubleValue());
        m.put("incomeGrowth", formatIncomeGrowth(monthlyIncome, previousIncome));
        m.put("closureRate", safePercent(completedTasks, totalTasks));
        m.put("timelyRate", safePercent(timelyCompleted, completedTasks));
        m.put("qcPassRate", safePercent(qualityScoreSum, qualityTotalSum));
        TeamComposition teamComposition = teamCompositionRepository.findByDoctorIdAndIsActiveTrue(profile.getId()).orElse(null);
        int teamSize = 1;
        if (teamComposition != null) {
            if (teamComposition.getSupervisorId() != null) teamSize++;
            if (teamComposition.getPharmacistId() != null) teamSize++;
            if (teamComposition.getCareWorkerId() != null) teamSize++;
        }
        m.put("teamSize", teamSize);
        m.put("teamOnlineToday", Math.toIntExact(followupTaskRepository.countDistinctDoctorKeysByDueDate(LocalDate.now())));
        return m;
    }

    /** P9 绩效统计 — HYBRID 接口化，非真实绩效清分完成 */
    public Map<String, Object> getPerformanceStats(String doctorKey, String month) {
        List<DoctorSettlement> settlements = doctorSettlementRepository
                .findByDoctorKeyAndPeriodMonthOrderByCompletedAtDesc(doctorKey, month);
        List<DoctorQualityScore> qualities = doctorQualityScoreRepository
                .findByDoctorKeyAndPeriodMonthOrderByDimensionAsc(doctorKey, month)
                .stream()
                .sorted(Comparator.comparingInt(q -> qualityDimensionOrder(q.getDimension())))
                .collect(Collectors.toList());

        int settledTotal = settlements.stream()
                .filter(s -> "SETTLED".equals(s.getStatus()))
                .mapToInt(s -> safeInt(s.getAmount()))
                .sum();
        int pendingTotal = settlements.stream()
                .filter(s -> !"SETTLED".equals(s.getStatus()) && !"REJECTED".equals(s.getStatus()))
                .mapToInt(s -> safeInt(s.getAmount()))
                .sum();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("periodMonth", month);
        result.put("settledTotal", settledTotal);
        result.put("pendingTotal", pendingTotal);
        result.put("settlements", settlements.stream().map(this::mapSettlement).collect(Collectors.toList()));
        result.put("qualityDimensions", qualities.stream().map(this::mapQuality).collect(Collectors.toList()));
        return result;
    }

    /** P17 结算详情 — HYBRID 接口化，非真实结算系统对接完成 */
    public Map<String, Object> getSettlementDetail(String doctorKey, Long id) {
        DoctorSettlement settlement = doctorSettlementRepository.findByDoctorKeyAndId(doctorKey, id)
                .orElseThrow(() -> new IllegalArgumentException("Settlement not found: " + id));
        return mapSettlementDetail(settlement);
    }

    /** P22/P23: 获取当前医生的团队成员聚合信息 */
    public Map<String, Object> getTeamInfo(String doctorKey) {
        Map<String, Object> result = new LinkedHashMap<>();
        var doctor = doctorProfileRepository.findByDoctorKey(doctorKey).orElse(null);
        if (doctor == null) {
            return result;
        }

        TeamComposition team = teamCompositionRepository.findByDoctorIdAndIsActiveTrue(doctor.getId()).orElse(null);
        List<Map<String, Object>> members = new ArrayList<>();

        Map<String, Object> doctorMember = new LinkedHashMap<>();
        doctorMember.put("id", "doc_" + doctor.getId());
        doctorMember.put("name", doctor.getName());
        doctorMember.put("role", "家庭医生");
        doctorMember.put("type", "团队长");
        doctorMember.put("institution", resolveInstitution(doctor.getInstitution()));
        doctorMember.put("specialty", doctor.getSpecialty());
        doctorMember.put("phone", doctor.getPhone());
        doctorMember.put("isMe", true);
        members.add(doctorMember);

        if (team != null) {
            if (team.getSupervisorId() != null) {
                supervisingDoctorRepository.findById(team.getSupervisorId()).ifPresent(supervisor -> {
                    Map<String, Object> member = new LinkedHashMap<>();
                    member.put("id", "sup_" + supervisor.getId());
                    member.put("name", supervisor.getName());
                    member.put("role", "专科协作医生");
                    member.put("type", supervisorType(supervisor.getTitle(), supervisor.getSpecialty()));
                    member.put("institution", supervisor.getHospital());
                    member.put("specialty", supervisor.getSpecialty());
                    member.put("phone", supervisor.getPhone());
                    member.put("isMe", false);
                    members.add(member);
                });
            }

            if (team.getPharmacistId() != null) {
                pharmacistRepository.findById(team.getPharmacistId()).ifPresent(pharmacist -> {
                    Map<String, Object> member = new LinkedHashMap<>();
                    member.put("id", "pha_" + pharmacist.getId());
                    member.put("name", pharmacist.getName());
                    member.put("role", "临床药师");
                    member.put("type", "药师服务");
                    member.put("institution", pharmacist.getHospital());
                    member.put("specialty", pharmacist.getSpecialty());
                    member.put("phone", pharmacist.getPhone());
                    member.put("isMe", false);
                    members.add(member);
                });
            }

            if (team.getCareWorkerId() != null) {
                careWorkerRepository.findById(team.getCareWorkerId()).ifPresent(careWorker -> {
                    Map<String, Object> member = new LinkedHashMap<>();
                    member.put("id", "cw_" + careWorker.getId());
                    member.put("name", careWorker.getName());
                    member.put("role", "长护险照护师");
                    member.put("type", "居家照护");
                    member.put("institution", "XX照护服务机构");
                    member.put("specialty", careWorker.getCertType() + " · " + careWorker.getCertLevel());
                    member.put("phone", careWorker.getPhone());
                    member.put("isMe", false);
                    members.add(member);
                });
            }
        }

        result.put("members", members);
        result.put("teamSize", members.size());
        result.put("teamName", doctor.getName() + "家庭医生团队");
        result.put("institution", resolveInstitution(doctor.getInstitution()));
        return result;
    }

    /** P11: 获取医生工作台优先级任务队列 */
    public List<Map<String, Object>> getPriorityTasks(String doctorKey) {
        List<FollowupTask> tasks = followupTaskRepository.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(t -> t.getStatus() != null && !"completed".equals(t.getStatus()))
                .sorted(Comparator
                        .comparingInt((FollowupTask t) -> taskPriorityRank(t.getTaskType()))
                        .thenComparing(FollowupTask::getDueDate, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(FollowupTask::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .limit(5)
                .collect(Collectors.toList());

        LocalDateTime now = LocalDateTime.now();
        return tasks.stream().map(t -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("taskId", t.getId());
            m.put("patientKey", t.getPatientKey());
            m.put("patientName", healthProfileRepository.findByPersonaKey(t.getPatientKey())
                    .map(HealthProfile::getName)
                    .orElse(t.getPatientKey()));
            m.put("taskType", normalizeTaskType(t.getTaskType()));
            m.put("diseaseName", t.getDiseaseName());
            m.put("reason", firstNonBlank(t.getReason(), t.getDiseaseName(), "待处理任务"));
            m.put("dueDate", t.getDueDate() != null ? t.getDueDate().toString() : null);
            m.put("taskNo", t.getTaskNo());
            m.put("remainingHours", remainingHours(t.getDueDate(), now));
            m.put("urgencyLabel", urgencyLabel(t.getTaskType()));
            return m;
        }).collect(Collectors.toList());
    }

    /** P14: 批量创建推送通知任务 */
    public Map<String, Object> batchNotify(String doctorKey, Map<String, Object> request) {
        @SuppressWarnings("unchecked")
        List<String> residentKeys = (List<String>) request.getOrDefault("residentKeys", List.of());
        String ruleId = (String) request.getOrDefault("ruleId", "");
        String ruleName = (String) request.getOrDefault("ruleName", "");
        String channel = (String) request.getOrDefault("channel", "APP");
        String templateContent = (String) request.getOrDefault("templateContent", "");

        int created = 0;
        for (String key : residentKeys) {
            FollowupTask task = new FollowupTask();
            task.setDoctorKey(doctorKey);
            task.setPatientKey(key);
            task.setTaskType("蓝");
            task.setDiseaseName(ruleName);
            task.setTemplateName(ruleId + " " + ruleName);
            task.setReason("批量推送 [" + channel + "] "
                    + templateContent.substring(0, Math.min(100, templateContent.length())));
            task.setPushToPatient(true);
            task.setStatus("pending");
            task.setVisitType("push");
            task.setTriggerSource("batch_blue");
            task.setDueDate(LocalDate.now().plusDays(7));
            task.setCreatedAt(LocalDateTime.now());
            followupTaskRepository.save(task);
            created++;
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("created", created);
        result.put("channel", channel);
        result.put("ruleId", ruleId);
        return result;
    }

    /** P21: 获取已推送到居民端的通知列表 */
    public List<Map<String, Object>> getPushNotifications(String doctorKey) {
        return followupTaskRepository.findByDoctorKeyAndPushToPatientTrueOrderByCreatedAtDesc(doctorKey)
                .stream()
                .map(task -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", task.getId());
                    result.put("type", mapNotifyType(task));
                    result.put("title", buildNotifyTitle(task));
                    result.put("desc", task.getReason());
                    result.put("time", formatRelativeTime(task.getCreatedAt()));
                    result.put("status", "completed".equals(task.getStatus()) ? "confirmed" : "pending");
                    result.put("patientKey", task.getPatientKey());
                    healthProfileRepository.findByPersonaKey(task.getPatientKey()).ifPresent(profile ->
                            result.put("patientName", profile.getName()));

                    Map<String, Object> detail = new LinkedHashMap<>();
                    detail.put("taskType", task.getTaskType());
                    detail.put("templateName", task.getTemplateName());
                    detail.put("deadline", task.getDueDate() != null ? task.getDueDate().toString() : null);
                    detail.put("triggerSource", task.getTriggerSource());
                    detail.put("visitType", task.getVisitType());
                    result.put("detail", detail);
                    return result;
                })
                .collect(Collectors.toList());
    }

    /** P15: 获取医生下发的任务追踪列表（含居民端完成状态） */
    public List<Map<String, Object>> getTaskTracking(String doctorKey) {
        LocalDate today = LocalDate.now();
        return followupTaskRepository.findByDoctorKeyOrderByDueDateAsc(doctorKey)
                .stream()
                .map(task -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    boolean isDone = "completed".equals(task.getStatus());
                    boolean overdue = isOverdue(task);

                    result.put("id", task.getId());
                    result.put("patientKey", task.getPatientKey());
                    result.put("type", task.getDiseaseName());
                    result.put("time", task.getCreatedAt() != null ? task.getCreatedAt().toLocalDate().toString() : null);
                    result.put("deadline", task.getDueDate() != null ? task.getDueDate().toString() : null);
                    result.put("status", isDone ? "已完成" : overdue ? "已逾期" : "进行中");
                    result.put("reminders", reminderDeliveryLogRepository.countByTaskId(task.getId()));
                    result.put("taskType", task.getTaskType());
                    healthProfileRepository.findByPersonaKey(task.getPatientKey()).ifPresent(profile ->
                            result.put("name", profile.getName()));
                    return result;
                })
                .collect(Collectors.toList());
    }

    private boolean isOverdue(FollowupTask task) {
        return !"completed".equals(task.getStatus())
                && !"skipped".equals(task.getStatus())
                && task.getDueDate() != null
                && task.getDueDate().isBefore(LocalDate.now());
    }

    private Map<String, Object> buildResidentSummary(HealthProfile p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("personaKey", p.getPersonaKey());
        m.put("name", maskName(p.getPersonaKey(), p.getName()));
        m.put("gender", "M".equals(p.getGender()) ? "男" : "女");
        m.put("age", p.getBirthDate() != null
                ? Period.between(p.getBirthDate(), LocalDate.now()).getYears() : 0);
        m.put("teamName", p.getTeamName());
        m.put("doctorName", p.getDoctorName());
        m.put("populationCategory", p.getPopulationCategory());
        String cat = p.getPopulationCategory() != null ? p.getPopulationCategory() : "";
        m.put("riskColor", cat.startsWith("慢病") || cat.startsWith("长护") ? "红"
                : cat.startsWith("风险") ? "黄" : "蓝");
        List<ChronicDisease> diseases = chronicDiseaseRepository.findByPersonaKey(p.getPersonaKey());
        m.put("tags", diseases.stream()
                .map(d -> abbreviateDisease(d.getDiseaseName()))
                .collect(Collectors.toList()));
        m.put("isLtcEligible", Boolean.TRUE.equals(p.getIsLtcEligible()));

        // annualCost: sum of cash_pay for current year
        BigDecimal annualCost = residentSettlementRepository.sumCashPayLatestYear(p.getPersonaKey());
        m.put("annualCost", annualCost);

        // latestBp: latest blood_pressure as "systolic/diastolic"
        vitalMeasurementRepository.findTop1ByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(
                p.getPersonaKey(), "blood_pressure").ifPresentOrElse(
                bp -> m.put("latestBp", bp.getValue1().intValue() + "/" + bp.getValue2().intValue()),
                () -> m.put("latestBp", null));

        // latestBg: latest blood_glucose value
        vitalMeasurementRepository.findTop1ByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(
                p.getPersonaKey(), "blood_glucose").ifPresentOrElse(
                bg -> m.put("latestBg", bg.getValue1().toString()),
                () -> m.put("latestBg", null));

        // lastFollowupDate: latest completed followup task
        followupTaskRepository.findTop1ByPatientKeyAndStatusOrderByLastVisitDateDesc(
                p.getPersonaKey(), "completed").ifPresentOrElse(
                t -> m.put("lastFollowupDate", t.getLastVisitDate() != null ? t.getLastVisitDate().toString() : null),
                () -> m.put("lastFollowupDate", null));

        // hasAbnormal7d: any abnormal vitals in last 7 days
        LocalDateTime sevenDaysAgo = LocalDateTime.now().minusDays(7);
        boolean hasAbnormalBp = vitalMeasurementRepository
                .findByPersonaKeyAndMetricTypeAndMeasuredAtAfter(p.getPersonaKey(), "blood_pressure", sevenDaysAgo)
                .stream()
                .anyMatch(v -> v.getValue1().intValue() > 140 || v.getValue2().intValue() > 90);
        boolean hasAbnormalBg = vitalMeasurementRepository
                .findByPersonaKeyAndMetricTypeAndMeasuredAtAfter(p.getPersonaKey(), "blood_glucose", sevenDaysAgo)
                .stream()
                .anyMatch(v -> v.getValue1().doubleValue() > 7.0);
        m.put("hasAbnormal7d", hasAbnormalBp || hasAbnormalBg);
        m.put("careGapOverdueCount", careGapInstanceRepository.findByPersonaKey(p.getPersonaKey()).stream()
                .filter(gap -> "OVERDUE".equalsIgnoreCase(gap.getStatus()))
                .count());
        m.put("ltcHardTriggerCount", ltcRiskAssessmentRepository.findByPersonaKeyAndIsCurrentTrue(p.getPersonaKey())
                .map(assessment -> "RED".equalsIgnoreCase(assessment.getRiskColor()) ? 1 : 0)
                .orElse(0));

        return m;
    }

    private String maskName(String personaKey, String name) {
        // 11 人核心 protagonist 白名单:doctor 端名册显示真名,让家医辨识熟脸
        if (PersonaWhitelist.isProtagonist(personaKey)) return name;
        if (name == null || name.length() <= 1) return name;
        return name.charAt(0) + "X" + name.substring(Math.min(2, name.length()));
    }

    private String abbreviateDisease(String name) {
        if (name == null) return "";
        if (name.contains("高血压")) return "高血压";
        if (name.contains("糖尿病")) return "糖尿病";
        if (name.contains("冠心病")) return "冠心病";
        if (name.contains("脑血管")) return "脑卒中";
        if (name.contains("慢阻肺") || name.contains("慢性阻塞")) return "COPD";
        if (name.contains("心力衰竭")) return "心衰";
        if (name.contains("肾脏病")) return "CKD";
        if (name.contains("透析")) return "透析";
        if (name.contains("肿瘤")) return "恶性肿瘤";
        return name.length() > 6 ? name.substring(0, 6) : name;
    }

    private String mapNotifyType(FollowupTask task) {
        if ("phone".equals(task.getVisitType()) || "home".equals(task.getVisitType())) {
            return "followup";
        }
        return "task";
    }

    private String buildNotifyTitle(FollowupTask task) {
        if ("红".equals(task.getTaskType())) {
            return task.getDiseaseName() + "异常预警通知";
        }
        if ("黄".equals(task.getTaskType())) {
            return task.getDiseaseName() + "随访服务通知";
        }
        return task.getTemplateName() != null ? task.getTemplateName() : "健康任务通知";
    }

    private String formatRelativeTime(LocalDateTime dateTime) {
        if (dateTime == null) return "";
        long minutes = java.time.Duration.between(dateTime, LocalDateTime.now()).toMinutes();
        if (minutes < 1) return "刚刚";
        if (minutes < 60) return minutes + "分钟前";
        long hours = minutes / 60;
        if (hours < 24) return hours + "小时前";
        long days = hours / 24;
        return days + "天前";
    }

    private String supervisorType(String title, String specialty) {
        if (title != null) {
            if (title.contains("心内科")) return "心内科";
            if (title.contains("内分泌")) return "内分泌";
            if (title.contains("神经内科")) return "神经内科";
        }
        if (specialty != null && !specialty.isBlank()) {
            return specialty.split(" · ")[0];
        }
        return "专科";
    }

    public List<Map<String, Object>> getFollowupAnswers(String doctorKey, String patientKey) {
        List<FollowupTask> tasks = (patientKey != null && !patientKey.isBlank())
                ? followupTaskRepository.findByPatientKeyAndAnswerJsonIsNotNullOrderByCreatedAtDesc(patientKey)
                : followupTaskRepository.findByDoctorKeyAndAnswerJsonIsNotNullOrderByCreatedAtDesc(doctorKey);

        return tasks.stream().map(t -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("taskId", t.getId());
            m.put("patientKey", t.getPatientKey());
            m.put("templateName", t.getDiseaseName());
            m.put("answerJson", t.getAnswerJson());
            m.put("createdAt", t.getCreatedAt().toString());
            healthProfileRepository.findByPersonaKey(t.getPatientKey()).ifPresent(p ->
                    m.put("patientName", p.getName()));
            return m;
        }).collect(Collectors.toList());
    }

    private Map<String, Object> mapSettlement(DoctorSettlement settlement) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", settlement.getId());
        m.put("taskNo", settlement.getTaskNo());
        m.put("settlementType", settlement.getSettlementType());
        m.put("residentDesc", settlement.getResidentDesc());
        m.put("amount", safeInt(settlement.getAmount()));
        m.put("status", settlement.getStatus());
        m.put("settledDate", settlement.getSettledDate() != null ? settlement.getSettledDate().toString() : null);
        m.put("completedAt", settlement.getCompletedAt() != null ? settlement.getCompletedAt().toString() : null);
        m.put("qScore", settlement.getQScore());
        m.put("qGrade", settlement.getQGrade());
        m.put("rejectReason", settlement.getRejectReason());
        return m;
    }

    private Map<String, Object> mapSettlementDetail(DoctorSettlement settlement) {
        Map<String, Object> m = mapSettlement(settlement);
        m.put("serviceTime", settlement.getServiceTime() != null ? settlement.getServiceTime().toString() : null);
        m.put("processType", settlement.getProcessType());
        m.put("auditRate", settlement.getAuditRate());
        m.put("auditResult", settlement.getAuditResult());
        m.put("auditAt", settlement.getAuditAt() != null ? settlement.getAuditAt().toString() : null);
        m.put("auditBy", settlement.getAuditBy());

        Map<String, Object> evidence = new LinkedHashMap<>();
        evidence.put("gps", Boolean.TRUE.equals(settlement.getEvidenceGps()));
        evidence.put("photo", safeInt(settlement.getEvidencePhoto()));
        evidence.put("audio", safeInt(settlement.getEvidenceAudio()));
        evidence.put("audioIssue", Boolean.TRUE.equals(settlement.getEvidenceAudioIssue()));
        m.put("evidence", evidence);
        return m;
    }

    private Map<String, Object> mapQuality(DoctorQualityScore quality) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("dimension", quality.getDimension());
        m.put("dimensionName", quality.getDimensionName());
        m.put("score", safeInt(quality.getScore()));
        m.put("total", safeInt(quality.getTotal()));
        m.put("items", parseItemsJson(quality.getItemsJson()));
        return m;
    }

    private List<Map<String, Object>> parseItemsJson(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<Map<String, Object>>>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private int qualityDimensionOrder(String dimension) {
        return switch (dimension) {
            case "CONTRACT" -> 1;
            case "CHRONIC" -> 2;
            case "REFERRAL" -> 3;
            case "SATISFACTION" -> 4;
            default -> 99;
        };
    }

    private int safeInt(Integer value) {
        return value != null ? value : 0;
    }

    private String resolveInstitution(String institution) {
        return institution != null && !institution.isBlank() ? institution : "社区卫生服务中心";
    }

    private String normalizeTaskType(String taskType) {
        return taskType != null && !taskType.isBlank() ? taskType : "黄";
    }

    private int taskPriorityRank(String taskType) {
        return switch (normalizeTaskType(taskType)) {
            case "红" -> 0;
            case "黄" -> 1;
            case "蓝" -> 2;
            default -> 3;
        };
    }

    private String urgencyLabel(String taskType) {
        return switch (normalizeTaskType(taskType)) {
            case "红" -> "必须处理";
            case "黄" -> "建议处理";
            case "蓝" -> "常规提醒";
            default -> "建议处理";
        };
    }

    private Double remainingHours(LocalDate dueDate, LocalDateTime now) {
        if (dueDate == null || now == null) {
            return null;
        }
        long minutes = ChronoUnit.MINUTES.between(now, dueDate.plusDays(1).atStartOfDay());
        return Math.round((minutes / 60.0) * 10.0) / 10.0;
    }

    @SafeVarargs
    private final String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }

    private BigDecimal sumSettledAmount(String doctorKey, String periodMonth) {
        long fen = doctorSettlementRepository
                .findByDoctorKeyAndPeriodMonthOrderByCompletedAtDesc(doctorKey, periodMonth)
                .stream()
                .filter(s -> "SETTLED".equals(s.getStatus()))
                .mapToLong(s -> safeInt(s.getAmount()))
                .sum();
        return BigDecimal.valueOf(fen, 2);
    }

    private int safePercent(long numerator, long denominator) {
        if (denominator <= 0) {
            return 0;
        }
        return (int) Math.round((numerator * 100.0) / denominator);
    }

    private String formatIncomeGrowth(BigDecimal currentIncome, BigDecimal previousIncome) {
        if (previousIncome == null || previousIncome.compareTo(BigDecimal.ZERO) == 0) {
            return currentIncome.compareTo(BigDecimal.ZERO) > 0 ? "+100%" : "0%";
        }
        BigDecimal changePct = currentIncome.subtract(previousIncome)
                .divide(previousIncome, 4, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100));
        long rounded = Math.round(changePct.doubleValue());
        return (rounded > 0 ? "+" : "") + rounded + "%";
    }
}
