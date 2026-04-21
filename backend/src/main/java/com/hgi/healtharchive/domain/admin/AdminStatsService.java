package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.domain.crossend.Referral;
import com.hgi.healtharchive.domain.crossend.ReferralRepository;
import com.hgi.healtharchive.domain.crossend.ServiceCompletion;
import com.hgi.healtharchive.domain.crossend.ServiceCompletionRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.homevisit.CarePlanRepository;
import com.hgi.healtharchive.domain.homevisit.HomeVisitRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.LtcServiceRecord;
import com.hgi.healtharchive.domain.record.LtcServiceRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminStatsService {

    private final FollowupTaskRepository followupTaskRepo;
    private final ServiceCompletionRepository serviceCompletionRepo;
    private final ReferralRepository referralRepo;
    private final HealthProfileRepository healthProfileRepo;
    private final HgiScoreRepository hgiScoreRepo;
    private final ChronicDiseaseRepository chronicDiseaseRepo;
    private final DoctorProfileRepository doctorProfileRepo;
    private final SystemNotificationService notificationService;
    private final LtcServiceRecordRepository ltcServiceRecordRepository;
    private final HomeVisitRepository homeVisitRepository;
    private final CarePlanRepository carePlanRepository;

    // ── Overview KPIs ────────────────────────────────────────────────────────

    public Map<String, Object> getOverview() {
        long totalTasks     = followupTaskRepo.count();
        long completedTasks = followupTaskRepo.countByStatus("completed");
        long pendingConfirm = serviceCompletionRepo.countByPatientConfirmedFalse();
        long confirmedSvcs  = serviceCompletionRepo.countByPatientConfirmedTrue();
        long approvedSvcs   = serviceCompletionRepo.countByApprovalStatus("approved");
        long totalReferrals = referralRepo.count();
        long patientsCovered = healthProfileRepo.count();
        long overdueCount   = followupTaskRepo.countByDueDateBeforeAndStatusIn(
                LocalDate.now(), List.of("pending", "called"));
        long completionRate = totalTasks == 0 ? 0 : completedTasks * 100 / totalTasks;

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("totalTasks",      totalTasks);
        map.put("completedTasks",  completedTasks);
        map.put("completionRate",  completionRate);
        map.put("pendingConfirm",  pendingConfirm);
        map.put("confirmedSvcs",   confirmedSvcs);
        map.put("approvedSvcs",    approvedSvcs);
        map.put("totalReferrals",  totalReferrals);
        map.put("patientsCovered", patientsCovered);
        map.put("overdueCount",    overdueCount);
        return map;
    }

    // ── Trend (daily counts for last N days) ─────────────────────────────────

    public List<Map<String, Object>> getTrend(int days) {
        LocalDateTime cutoff = LocalDateTime.now().minusDays(days);
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MM-dd");

        // Group followup_tasks by created_at date
        List<FollowupTask> tasks = followupTaskRepo.findAll().stream()
                .filter(t -> t.getDueDate() != null
                        && t.getDueDate().atStartOfDay().isAfter(cutoff))
                .collect(Collectors.toList());

        // Group service_completions by created_at date
        List<ServiceCompletion> svcs = serviceCompletionRepo.findAll().stream()
                .filter(s -> s.getCreatedAt() != null && s.getCreatedAt().isAfter(cutoff))
                .collect(Collectors.toList());

        // Build date range
        Map<String, int[]> buckets = new LinkedHashMap<>();
        for (int i = days - 1; i >= 0; i--) {
            String key = LocalDate.now().minusDays(i).format(fmt);
            buckets.put(key, new int[]{0, 0});
        }

        for (FollowupTask t : tasks) {
            String key = t.getDueDate().format(fmt);
            if (buckets.containsKey(key)) buckets.get(key)[0]++;
        }
        for (ServiceCompletion s : svcs) {
            String key = s.getCreatedAt().toLocalDate().format(fmt);
            if (buckets.containsKey(key)) buckets.get(key)[1]++;
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (Map.Entry<String, int[]> e : buckets.entrySet()) {
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date",         e.getKey());
            point.put("taskCount",    e.getValue()[0]);
            point.put("serviceCount", e.getValue()[1]);
            result.add(point);
        }
        return result;
    }

    // ── Doctor Stats ──────────────────────────────────────────────────────────

    public List<Map<String, Object>> getDoctorStats() {
        List<DoctorProfile> doctors = doctorProfileRepo.findAll();
        List<Map<String, Object>> result = new ArrayList<>();

        for (DoctorProfile doc : doctors) {
            String key = doc.getDoctorKey();

            long total     = followupTaskRepo.countByDoctorKeyAndStatus(key, "pending")
                           + followupTaskRepo.countByDoctorKeyAndStatus(key, "called")
                           + followupTaskRepo.countByDoctorKeyAndStatus(key, "completed")
                           + followupTaskRepo.countByDoctorKeyAndStatus(key, "waiting_resident");
            long completed = followupTaskRepo.countByDoctorKeyAndStatus(key, "completed");
            long overdue   = followupTaskRepo.countByDoctorKeyAndDueDateBeforeAndStatusIn(
                    key, LocalDate.now(), List.of("pending", "called"));
            long totalRed    = countByDoctorAndType(key, "红");
            long completedRed = countCompletedByDoctorAndType(key, "红");
            long totalYellow  = countByDoctorAndType(key, "黄");
            long completedYellow = countCompletedByDoctorAndType(key, "黄");
            long totalBlue    = countByDoctorAndType(key, "蓝");
            long completedBlue = countCompletedByDoctorAndType(key, "蓝");
            long referralsCount = referralRepo.findByDoctorKeyOrderByCreatedAtDesc(key).size();
            long confirmedSvcs  = serviceCompletionRepo.findAll().stream()
                    .filter(s -> key.equals(s.getDoctorKey()) && Boolean.TRUE.equals(s.getPatientConfirmed()))
                    .count();

            long rate = total == 0 ? 0 : completed * 100 / total;

            Map<String, Object> m = new LinkedHashMap<>();
            m.put("doctorKey",   key);
            m.put("name",        doc.getName());
            m.put("title",       doc.getTitle());
            m.put("department",  doc.getDepartment());
            m.put("totalTasks",  total);
            m.put("completed",   completed);
            m.put("completionRate", rate);
            m.put("overdue",     overdue);
            m.put("referrals",   referralsCount);
            m.put("confirmedServices", confirmedSvcs);
            m.put("breakdown", Map.of(
                "red",    Map.of("total", totalRed,    "completed", completedRed),
                "yellow", Map.of("total", totalYellow, "completed", completedYellow),
                "blue",   Map.of("total", totalBlue,   "completed", completedBlue)
            ));
            result.add(m);
        }
        return result;
    }

    private long countByDoctorAndType(String doctorKey, String taskType) {
        return followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(t -> taskType.equals(t.getTaskType()))
                .count();
    }

    private long countCompletedByDoctorAndType(String doctorKey, String taskType) {
        return followupTaskRepo.findByDoctorKeyAndStatusOrderByDueDateAsc(doctorKey, "completed").stream()
                .filter(t -> taskType.equals(t.getTaskType()))
                .count();
    }

    // ── Service List (for payment review) ────────────────────────────────────

    public List<Map<String, Object>> getServiceList(String status) {
        List<ServiceCompletion> svcs = (status == null || status.isBlank())
                ? serviceCompletionRepo.findAllByOrderByCreatedAtDesc()
                : serviceCompletionRepo.findByApprovalStatusOrderByCreatedAtDesc(status);

        // Build patient name lookup
        Map<String, String> patientNames = new HashMap<>();
        healthProfileRepo.findAll().forEach(p -> patientNames.put(p.getPersonaKey(), p.getName()));

        // Build doctor name lookup
        Map<String, String> doctorNames = new HashMap<>();
        doctorProfileRepo.findAll().forEach(d -> doctorNames.put(d.getDoctorKey(), d.getName()));

        return svcs.stream().map(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id",               s.getId());
            m.put("followupTaskId",   s.getFollowupTaskId());
            m.put("patientKey",       s.getPatientKey());
            m.put("patientName",      patientNames.getOrDefault(s.getPatientKey(), s.getPatientKey()));
            m.put("doctorKey",        s.getDoctorKey());
            m.put("doctorName",       doctorNames.getOrDefault(s.getDoctorKey(), s.getDoctorKey()));
            m.put("serviceSummary",   s.getServiceSummary());
            m.put("patientConfirmed", s.getPatientConfirmed());
            m.put("patientConfirmTime", s.getPatientConfirmTime());
            m.put("approvalStatus",   s.getApprovalStatus());
            m.put("approvedAt",       s.getApprovedAt());
            m.put("createdAt",        s.getCreatedAt());
            return m;
        }).collect(Collectors.toList());
    }

    // ── Approve / Reject ──────────────────────────────────────────────────────

    public Map<String, Object> approveService(Long id, boolean approved) {
        ServiceCompletion sc = serviceCompletionRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Service completion not found: " + id));
        String previousStatus = sc.getApprovalStatus();
        sc.setApprovalStatus(approved ? "approved" : "rejected");
        sc.setApprovedAt(LocalDateTime.now());
        sc.setApprovedBy("admin");
        serviceCompletionRepo.save(sc);

        if (approved) {
            if (!"approved".equals(previousStatus)) {
                createSettlementRecord(sc);
            }
            notificationService.notify(
                    sc.getPatientKey(),
                    "您的服务记录已审批通过，结算金额已生成，请查看账单明细");
            if (sc.getDoctorKey() != null && !sc.getDoctorKey().isBlank()) {
                notificationService.notify(
                        sc.getDoctorKey(),
                        notificationService.getPatientName(sc.getPatientKey()) + "的服务记录已审批通过，结算单已生成");
            }
        } else {
            notificationService.notify(
                    sc.getPatientKey(),
                    "您的服务记录审批未通过，如有疑问请联系管理员");
            if (sc.getDoctorKey() != null && !sc.getDoctorKey().isBlank()) {
                notificationService.notify(
                        sc.getDoctorKey(),
                        notificationService.getPatientName(sc.getPatientKey()) + "的服务记录审批未通过，请补充材料后重提");
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id",             sc.getId());
        result.put("approvalStatus", sc.getApprovalStatus());
        result.put("approvedAt",     sc.getApprovedAt());
        return result;
    }

    private void createSettlementRecord(ServiceCompletion sc) {
        LtcServiceRecord record = new LtcServiceRecord();
        record.setPersonaKey(sc.getPatientKey());
        record.setServiceDate(sc.getCreatedAt() != null
                ? sc.getCreatedAt().toLocalDate()
                : LocalDate.now());
        record.setStatus("confirmed");
        record.setFundPaid(new BigDecimal("65.00"));
        record.setPersonalPaid(new BigDecimal("15.00"));
        record.setDurationHours(1);

        if (sc.getHomeVisitId() != null) {
            homeVisitRepository.findById(sc.getHomeVisitId()).ifPresent(visit -> {
                if (visit.getVisitDate() != null) {
                    record.setServiceDate(visit.getVisitDate());
                }
                carePlanRepository.findById(visit.getCarePlanId()).ifPresent(plan ->
                        record.setServiceType(plan.getServiceType()));
            });
        }

        if (record.getServiceType() == null || record.getServiceType().isBlank()) {
            record.setServiceType("居家护理");
        }
        record.setCaregiverName(sc.getDoctorKey());
        ltcServiceRecordRepository.save(record);
    }

    // ── Patient List ──────────────────────────────────────────────────────────

    public List<Map<String, Object>> getPatientList() {
        List<HealthProfile> profiles = healthProfileRepo.findAllByOrderByIdAsc();

        return profiles.stream().map(p -> {
            String key = p.getPersonaKey();

            var hgiOpt = hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(key);
            int hScore     = hgiOpt.map(h -> h.getHScore() != null ? h.getHScore() : 0).orElse(0);
            int pScore     = hgiOpt.map(h -> h.getPScore() != null ? h.getPScore() : 0).orElse(0);
            String riskLevel = hgiOpt.map(h -> h.getRiskLevel() != null ? h.getRiskLevel() : "unknown").orElse("unknown");

            // Nested profile object — matches frontend PatientItem.profile shape
            Map<String, Object> profile = new LinkedHashMap<>();
            profile.put("id",             p.getId());
            profile.put("personaKey",     key);
            profile.put("name",           p.getName());
            profile.put("birthDate",      p.getBirthDate() != null ? p.getBirthDate().toString() : null);
            profile.put("gender",         p.getGender());
            profile.put("insuranceType",  p.getInsuranceType());
            profile.put("insuranceId",    p.getInsuranceId());
            profile.put("phone",          p.getPhone());
            profile.put("relation",       p.getRelation());
            profile.put("isLtcEligible",  p.getIsLtcEligible());
            profile.put("ltcLevel",       p.getLtcLevel());
            profile.put("isChronicDisease", p.getIsChronicDisease());

            Map<String, Object> m = new LinkedHashMap<>();
            m.put("profile",   profile);
            m.put("hScore",    hScore);
            m.put("pScore",    pScore);
            m.put("riskLevel", riskLevel);
            return m;
        }).collect(Collectors.toList());
    }
}
