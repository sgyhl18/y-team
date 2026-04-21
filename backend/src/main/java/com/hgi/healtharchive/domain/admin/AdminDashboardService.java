package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.domain.crossend.ServiceCompletionRepository;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStatRepository;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.hgi.MemberPolicyRepository;
import com.hgi.healtharchive.domain.homevisit.HomeVisitRecord;
import com.hgi.healtharchive.domain.homevisit.HomeVisitRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.LtcServiceRecordRepository;
import com.hgi.healtharchive.domain.workorder.WorkOrder;
import com.hgi.healtharchive.domain.workorder.WorkOrderRepository;
import com.hgi.healtharchive.domain.workorder.WorkOrderStatus;
import com.hgi.healtharchive.domain.workorder.WorkOrderType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminDashboardService {

    private final FollowupTaskRepository followupTaskRepo;
    private final HomeVisitRepository homeVisitRepo;
    private final ServiceCompletionRepository serviceCompletionRepo;
    private final WorkOrderRepository workOrderRepo;
    private final HealthProfileRepository profileRepo;
    private final ChronicDiseaseRepository chronicDiseaseRepo;
    private final AnnualInsuranceStatRepository annualInsuranceStatRepo;
    private final HgiScoreRepository hgiScoreRepo;
    private final MemberPolicyRepository memberPolicyRepo;
    private final LtcServiceRecordRepository ltcServiceRecordRepo;
    private final AnnualPaymentParamsRepository paramsRepo;
    private final DoctorProfileRepository doctorProfileRepo;

    // ─── Service Dashboard Stats ───────────────────────────────────────────────

    public Map<String, Object> getServiceStats() {
        Map<String, Object> result = new LinkedHashMap<>();
        YearMonth currentMonth = YearMonth.now();
        LocalDate monthStart = currentMonth.atDay(1);
        LocalDate monthEnd = currentMonth.atEndOfMonth();

        // Follow-up task stats
        List<FollowupTask> allTasks = followupTaskRepo.findAll();
        LocalDate today = LocalDate.now();
        long ftTotal = allTasks.size();
        long ftCompleted = allTasks.stream().filter(t -> "completed".equals(t.getStatus())).count();
        long ftPending = allTasks.stream().filter(t -> "pending".equals(t.getStatus())).count();
        long ftCalled = allTasks.stream().filter(t -> "called".equals(t.getStatus())).count();
        long ftSkipped = allTasks.stream().filter(t -> "skipped".equals(t.getStatus())).count();
        // BUG #3 OVERDUE-STAT 修复（2026-04-18）：TaskReminderService:81 会把 pending + dueDate 过期的
        // 任务 Scheduler 改为 status="overdue"，此处原仅 filter "pending" 漏掉转换后的 overdue 状态
        // 改为反向过滤：未完成（非 completed/skipped）且 dueDate 过期 = 逾期
        long ftOverdue = allTasks.stream()
                .filter(t -> t.getDueDate() != null && t.getDueDate().isBefore(today)
                        && !"completed".equals(t.getStatus()) && !"skipped".equals(t.getStatus()))
                .count();
        long ftWithAnswers = allTasks.stream().filter(t -> t.getAnswerJson() != null).count();

        Map<String, Object> followup = new LinkedHashMap<>();
        followup.put("total", ftTotal);
        followup.put("completed", ftCompleted);
        followup.put("called", ftCalled);
        followup.put("pending", ftPending);
        followup.put("skipped", ftSkipped);
        followup.put("overdue", ftOverdue);
        followup.put("withAnswers", ftWithAnswers);
        followup.put("completionRate", ftTotal > 0 ? round2((double) ftCompleted / ftTotal) : 0);
        followup.put("overdueRate", ftTotal > 0 ? round2((double) ftOverdue / ftTotal) : 0);
        result.put("followup", followup);

        // Home visit stats
        List<HomeVisitRecord> allVisits = homeVisitRepo.findAll();
        long hvTotal = allVisits.size();
        long hvCompleted = allVisits.stream()
                .filter(v -> "completed".equals(v.getStatus()) || "patient_confirmed".equals(v.getStatus())).count();
        long hvInProgress = allVisits.stream().filter(v -> "in_progress".equals(v.getStatus())).count();
        long hvScheduled = allVisits.stream().filter(v -> "scheduled".equals(v.getStatus())).count();

        Map<String, Object> homeVisit = new LinkedHashMap<>();
        homeVisit.put("total", hvTotal);
        homeVisit.put("completed", hvCompleted);
        homeVisit.put("inProgress", hvInProgress);
        homeVisit.put("scheduled", hvScheduled);
        homeVisit.put("completionRate", hvTotal > 0 ? round2((double) hvCompleted / hvTotal) : 0);
        result.put("homeVisit", homeVisit);

        // Service completion (patient confirmation)
        long scConfirmed = serviceCompletionRepo.countByPatientConfirmedTrue();
        long scPending = serviceCompletionRepo.countByPatientConfirmedFalse();
        long scTotal = scConfirmed + scPending;

        Map<String, Object> serviceCompletion = new LinkedHashMap<>();
        serviceCompletion.put("total", scTotal);
        serviceCompletion.put("confirmed", scConfirmed);
        serviceCompletion.put("pending", scPending);
        serviceCompletion.put("confirmRate", scTotal > 0 ? round2((double) scConfirmed / scTotal) : 0);
        result.put("serviceCompletion", serviceCompletion);

        // Work order funnel
        List<WorkOrder> allOrders = workOrderRepo.findAll();
        Map<String, Long> woByStatus = allOrders.stream()
                .collect(Collectors.groupingBy(o -> o.getStatus().name().toLowerCase(), Collectors.counting()));

        Map<String, Object> workOrder = new LinkedHashMap<>();
        workOrder.put("total", allOrders.size());
        workOrder.put("pending", woByStatus.getOrDefault("pending", 0L));
        workOrder.put("reviewing", woByStatus.getOrDefault("reviewing", 0L));
        workOrder.put("approved", woByStatus.getOrDefault("approved", 0L));
        workOrder.put("rejected", woByStatus.getOrDefault("rejected", 0L));
        workOrder.put("notified", woByStatus.getOrDefault("notified", 0L));

        // Work order by type
        Map<String, Long> woByType = allOrders.stream()
                .collect(Collectors.groupingBy(o -> o.getType().name(), Collectors.counting()));
        workOrder.put("byType", woByType);
        result.put("workOrder", workOrder);

        // Chronic disease population (distinct patients + disease distribution)
        Map<String, Long> diseaseMap = chronicDiseaseRepo.findAll().stream()
                .collect(Collectors.groupingBy(d -> d.getDiseaseName() != null ? d.getDiseaseName() : "其他",
                        Collectors.counting()));
        List<Map<String, Object>> diseaseList = diseaseMap.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", e.getKey());
                    m.put("count", e.getValue());
                    return m;
                })
                .collect(Collectors.toList());

        Map<String, Object> chronic = new LinkedHashMap<>();
        chronic.put("totalPatients", profileRepo.count());
        chronic.put("chronicCount", chronicDiseaseRepo.findAll().stream()
                .map(d -> d.getPersonaKey()).distinct().count());
        chronic.put("byDisease", diseaseList);
        result.put("chronicDisease", chronic);

        long activePatients = profileRepo.count();
        long chronicPopulation = ((Number) chronic.get("chronicCount")).longValue();
        long keyPopulation = hgiScoreRepo.countDistinctKeyPopulation();
        double followupCompletionRate = ftTotal > 0 ? round2(((double) ftCompleted / ftTotal) * 100) : 0.0;
        double avgHgiScore = round2(hgiScoreRepo.avgLatestTotalScore());
        long homeVisitCount = homeVisitRepo.countByVisitDateBetween(monthStart, monthEnd);
        long insuredPatients = memberPolicyRepo.countDistinctActivePersonaKeys();
        double insuranceCoverage = activePatients > 0 ? round2(((double) insuredPatients / activePatients) * 100) : 0.0;

        result.put("totalExpense", money(annualInsuranceStatRepo.sumTotalExpense()));
        result.put("fundPayment", money(annualInsuranceStatRepo.sumFundPayment()));
        result.put("personalExpense", money(annualInsuranceStatRepo.sumPersonalExpense()));
        result.put("careExpense", money(ltcServiceRecordRepo.sumTotalCareExpense()));
        result.put("ltcFundPayment", money(ltcServiceRecordRepo.sumLtcFundPayment()));
        result.put("highCostCount", annualInsuranceStatRepo.countHighCostPatients());
        result.put("chronicPopulation", chronicPopulation);
        result.put("followupCompletionRate", followupCompletionRate);
        result.put("keyPopulation", keyPopulation);
        result.put("avgHgiScore", avgHgiScore);
        result.put("homeVisitCount", homeVisitCount);
        result.put("activePatients", activePatients);
        result.put("insuranceCoverage", insuranceCoverage);

        return result;
    }

    // ─── Payment Params ────────────────────────────────────────────────────────

    public Map<String, Object> getPaymentParams(int year) {
        AnnualPaymentParams p = paramsRepo.findByYearAndRegionKey(year, "default")
                .orElseGet(() -> defaultParams(year));
        return toMap(p);
    }

    public Map<String, Object> savePaymentParams(int year, Map<String, Object> body) {
        AnnualPaymentParams p = paramsRepo.findByYearAndRegionKey(year, "default")
                .orElseGet(() -> defaultParams(year));

        if (body.containsKey("baseCapitationFee"))
            p.setBaseCapitationFee(new BigDecimal(body.get("baseCapitationFee").toString()));
        if (body.containsKey("prepayRatio"))
            p.setPrepayRatio(new BigDecimal(body.get("prepayRatio").toString()));
        if (body.containsKey("publicHealthFee"))
            p.setPublicHealthFee(new BigDecimal(body.get("publicHealthFee").toString()));
        if (body.containsKey("opdReimburseRate"))
            p.setOpdReimburseRate(new BigDecimal(body.get("opdReimburseRate").toString()));
        if (body.containsKey("specialReimburseRate"))
            p.setSpecialReimburseRate(new BigDecimal(body.get("specialReimburseRate").toString()));

        paramsRepo.save(p);
        return toMap(p);
    }

    // ─── Payment Forecast ──────────────────────────────────────────────────────

    public Map<String, Object> getPaymentForecast(int year) {
        AnnualPaymentParams p = paramsRepo.findByYearAndRegionKey(year, "default")
                .orElseGet(() -> defaultParams(year));

        // Enrolled count: all patients in system (in production would filter by insuranceType)
        long enrolledCount = profileRepo.count();

        BigDecimal capFee = p.getBaseCapitationFee();
        BigDecimal phFee = p.getPublicHealthFee();
        BigDecimal prepayRatio = p.getPrepayRatio();

        // Fund pool calculations
        BigDecimal annualCapPool = capFee.multiply(BigDecimal.valueOf(enrolledCount));
        BigDecimal annualPhPool = phFee.multiply(BigDecimal.valueOf(enrolledCount));
        BigDecimal totalFundPool = annualCapPool.add(annualPhPool);

        // 90% prepay pool, 10% performance pool
        BigDecimal prepayPool = annualCapPool.multiply(prepayRatio).setScale(2, RoundingMode.HALF_UP);
        BigDecimal performancePool = annualCapPool.subtract(prepayPool).setScale(2, RoundingMode.HALF_UP);

        // Monthly prepay
        BigDecimal monthlyPrepay = prepayPool.divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);

        // Current month progress
        int currentMonth = LocalDate.now().getMonthValue();
        int paidMonths = Math.min(currentMonth - 1, 12); // months already paid
        BigDecimal paidToDate = monthlyPrepay.multiply(BigDecimal.valueOf(paidMonths));

        // KPI estimate from current service data
        double kpiScore = computeKpiScore();
        double kpiScoreRounded = Math.round(kpiScore * 100.0) / 100.0;

        BigDecimal performanceForecast = performancePool.multiply(BigDecimal.valueOf(kpiScoreRounded))
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal recoverable = performancePool.subtract(performanceForecast).setScale(2, RoundingMode.HALF_UP);

        // KPI breakdown
        Map<String, Object> kpiBreakdown = computeKpiBreakdown();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("year", year);
        result.put("params", toMap(p));
        result.put("enrolledCount", enrolledCount);
        result.put("annualCapitationPool", annualCapPool);
        result.put("publicHealthPool", annualPhPool);
        result.put("totalFundPool", totalFundPool);
        result.put("prepayPool", prepayPool);
        result.put("performancePool", performancePool);
        result.put("monthlyPrepay", monthlyPrepay);
        result.put("currentMonth", currentMonth);
        result.put("paidToDate", paidToDate);
        result.put("prepayProgress", paidMonths > 0 && prepayPool.compareTo(BigDecimal.ZERO) > 0
                ? round2(paidToDate.doubleValue() / prepayPool.doubleValue()) : 0.0);
        result.put("kpiScoreEstimate", kpiScoreRounded);
        result.put("performanceForecast", performanceForecast);
        result.put("recoverableAmount", recoverable);
        result.put("kpiBreakdown", kpiBreakdown);
        return result;
    }

    // ─── Helpers ───────────────────────────────────────────────────────────────

    private double computeKpiScore() {
        Map<String, Object> breakdown = computeKpiBreakdown();
        double followupRate = ((Number) breakdown.get("followupRate")).doubleValue();
        double visitRate    = ((Number) breakdown.get("visitRate")).doubleValue();
        double confirmRate  = ((Number) breakdown.get("confirmRate")).doubleValue();
        double workorderRate = ((Number) breakdown.get("workorderRate")).doubleValue();
        return followupRate * 0.40 + visitRate * 0.30 + confirmRate * 0.20 + workorderRate * 0.10;
    }

    private Map<String, Object> computeKpiBreakdown() {
        LocalDate today = LocalDate.now();

        // 随访完成率 (40%)
        List<FollowupTask> tasks = followupTaskRepo.findAll();
        double followupRate = tasks.isEmpty() ? 1.0 :
                (double) tasks.stream().filter(t -> "completed".equals(t.getStatus())).count() / tasks.size();

        // 服务履约率 (30%)
        List<HomeVisitRecord> visits = homeVisitRepo.findAll();
        double visitRate = visits.isEmpty() ? 1.0 :
                (double) visits.stream()
                        .filter(v -> "completed".equals(v.getStatus()) || "patient_confirmed".equals(v.getStatus()))
                        .count() / visits.size();

        // 患者确认率 (20%)
        long scConfirmed = serviceCompletionRepo.countByPatientConfirmedTrue();
        long scTotal = scConfirmed + serviceCompletionRepo.countByPatientConfirmedFalse();
        double confirmRate = scTotal == 0 ? 1.0 : (double) scConfirmed / scTotal;

        // 工单闭环率 (10%)
        List<WorkOrder> orders = workOrderRepo.findAll();
        double workorderRate = orders.isEmpty() ? 1.0 :
                (double) orders.stream()
                        .filter(o -> "notified".equals(o.getStatus().name().toLowerCase()) ||
                                     "approved".equals(o.getStatus().name().toLowerCase()))
                        .count() / orders.size();

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("followupRate", round2(followupRate));
        m.put("visitRate", round2(visitRate));
        m.put("confirmRate", round2(confirmRate));
        m.put("workorderRate", round2(workorderRate));
        m.put("followupWeight", 0.40);
        m.put("visitWeight", 0.30);
        m.put("confirmWeight", 0.20);
        m.put("workorderWeight", 0.10);
        return m;
    }

    // ─── 服务监测明细（家医侧未完成 followup + 未完结 work_order；不含照护师/长护）──

    public List<Map<String, Object>> getServiceMonitoringOverdueDetails() {
        LocalDate today = LocalDate.now();
        LocalDateTime now = LocalDateTime.now();
        List<Map<String, Object>> result = new ArrayList<>();

        // 1) 随访逾期（规则与 service-stats.followup.overdue 对齐：未完成 + dueDate 过期）
        for (FollowupTask t : followupTaskRepo.findAll()) {
            boolean overdue = t.getDueDate() != null
                    && t.getDueDate().isBefore(today)
                    && !"completed".equals(t.getStatus())
                    && !"skipped".equals(t.getStatus());
            if (!overdue) continue;
            result.add(toFollowupRow(t, today));
        }

        // 2) 工单未完结（芹芹拍板 2026-04-19）
        //    展示 3 类：chronic / prescription / report_upload
        //    排除 3 类：ltc / incident / insurance_consult
        //    未完结状态：pending / reviewing / PENDING_ACCEPT / IN_PROGRESS / PENDING_QC
        Set<WorkOrderType> includedTypes = EnumSet.of(
                WorkOrderType.chronic, WorkOrderType.prescription, WorkOrderType.report_upload);
        Set<WorkOrderStatus> openStatuses = EnumSet.of(
                WorkOrderStatus.pending, WorkOrderStatus.reviewing,
                WorkOrderStatus.PENDING_ACCEPT, WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.PENDING_QC);
        for (WorkOrder wo : workOrderRepo.findAll()) {
            if (wo.getType() == null || !includedTypes.contains(wo.getType())) continue;
            if (wo.getStatus() == null || !openStatuses.contains(wo.getStatus())) continue;
            result.add(toWorkOrderRow(wo, now));
        }

        result.sort((a, b) -> Long.compare(
                ((Number) b.get("agingDays")).longValue(),
                ((Number) a.get("agingDays")).longValue()));
        return result;
    }

    private Map<String, Object> toFollowupRow(FollowupTask t, LocalDate today) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("category", "followup");
        m.put("categoryLabel", "随访任务");
        m.put("id", t.getId());
        m.put("taskNo", t.getTaskNo());
        m.put("title", firstNonBlank(t.getReason(), t.getDiseaseName(), "待处理任务"));
        m.put("taskType", t.getTaskType());
        m.put("status", t.getStatus());
        m.put("dueDate", t.getDueDate() != null ? t.getDueDate().toString() : null);
        // agingDays 语义随 category 变：随访=逾期天数，工单=等待天数（前端分语义展示）
        m.put("agingDays", ChronoUnit.DAYS.between(t.getDueDate(), today));
        fillDoctor(m, t.getDoctorKey());
        fillPatient(m, t.getPatientKey());
        return m;
    }

    private Map<String, Object> toWorkOrderRow(WorkOrder wo, LocalDateTime now) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("category", "workorder");
        m.put("categoryLabel", "工单");
        m.put("id", wo.getId());
        m.put("taskNo", wo.getOrderNo());
        m.put("title", wo.getTitle());
        m.put("taskType", wo.getType() != null ? wo.getType().name() : null);
        m.put("status", wo.getStatus() != null ? wo.getStatus().name() : null);
        m.put("dueDate", null);
        long days = wo.getSubmittedAt() != null
                ? Math.max(0, ChronoUnit.DAYS.between(wo.getSubmittedAt(), now))
                : 0L;
        m.put("agingDays", days);
        fillDoctor(m, wo.getAssigneeId());
        fillPatient(m, wo.getPersonaKey());
        return m;
    }

    private void fillDoctor(Map<String, Object> m, String doctorKey) {
        m.put("doctorKey", doctorKey);
        if (doctorKey == null || doctorKey.isBlank()) {
            m.put("doctorName", "未派工");
            m.put("doctorInstitution", null);
            return;
        }
        Optional<DoctorProfile> doctor = doctorProfileRepo.findByDoctorKey(doctorKey);
        m.put("doctorName", doctor.map(DoctorProfile::getName).orElse(doctorKey));
        m.put("doctorInstitution", doctor.map(DoctorProfile::getInstitution).orElse(null));
    }

    private void fillPatient(Map<String, Object> m, String patientKey) {
        m.put("patientKey", patientKey);
        if (patientKey == null) {
            m.put("patientName", null);
            return;
        }
        m.put("patientName", profileRepo.findByPersonaKey(patientKey)
                .map(HealthProfile::getName).orElse(patientKey));
    }

    private String firstNonBlank(String... values) {
        if (values == null) return null;
        for (String v : values) {
            if (v != null && !v.isBlank()) return v;
        }
        return null;
    }

    private AnnualPaymentParams defaultParams(int year) {
        AnnualPaymentParams p = new AnnualPaymentParams();
        p.setYear(year);
        p.setRegionKey("default");
        return p;
    }

    private Map<String, Object> toMap(AnnualPaymentParams p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("year", p.getYear());
        m.put("regionKey", p.getRegionKey());
        m.put("baseCapitationFee", p.getBaseCapitationFee());
        m.put("prepayRatio", p.getPrepayRatio());
        m.put("publicHealthFee", p.getPublicHealthFee());
        m.put("opdReimburseRate", p.getOpdReimburseRate());
        m.put("specialReimburseRate", p.getSpecialReimburseRate());
        return m;
    }

    private double round2(double v) {
        return Math.round(v * 10000.0) / 10000.0;
    }

    private BigDecimal money(BigDecimal value) {
        return value == null ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : value.setScale(2, RoundingMode.HALF_UP);
    }
}
