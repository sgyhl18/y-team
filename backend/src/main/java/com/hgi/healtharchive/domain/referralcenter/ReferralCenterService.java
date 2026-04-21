package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.common.PageUtil;
import com.hgi.healtharchive.domain.crossend.Referral;
import com.hgi.healtharchive.domain.crossend.ReferralRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReferralCenterService {

    private final ReferralRepository referralRepository;
    private final ServiceDirectoryRepository serviceDirectoryRepository;
    private final SystemNotificationService notificationService;
    private final FollowupAutoCreateService followupAutoCreateService;

    // V2.2 B5: 改科室 reason_code 枚举（与 DB 表的 CHECK 约束一致）
    private static final Set<String> ALLOWED_DEPT_REASON_CODES = Set.of(
            "SERVICE_MISMATCH", "CAPACITY_FULL", "BETTER_SPECIALTY", "PATIENT_REQUEST", "OTHER"
    );

    private static final List<String> WORKQUEUE_STATUSES = List.of(
            ReferralStatus.PENDING,
            ReferralStatus.ROUTING,
            ReferralStatus.DIRECT_BOOKING,
            ReferralStatus.TRIAGING,
            ReferralStatus.FAST_TRACKED,
            ReferralStatus.ADVICE_REQUESTED,
            ReferralStatus.SCHEDULED,
            ReferralStatus.IN_PROGRESS,
            ReferralStatus.SPECIALIST_DONE,
            ReferralStatus.REFERRING_BACK,
            ReferralStatus.CLOSED
    );

    public Page<Referral> listWorkQueue(String statusFilter, int page, int size, String dateRange) {
        Pageable pageable = PageUtil.ofAdmin(page, size, "createdAt", Sort.Direction.DESC);
        if (statusFilter != null && !statusFilter.isBlank()) {
            return referralRepository.findByStatusOrderByCreatedAtDesc(statusFilter, pageable);
        }
        if ("all".equalsIgnoreCase(dateRange)) {
            return referralRepository.findByStatusInOrderByCreatedAtDesc(WORKQUEUE_STATUSES, pageable);
        }
        return referralRepository.findByStatusInAndCreatedAtGreaterThanEqualOrderByCreatedAtDesc(
                WORKQUEUE_STATUSES,
                LocalDateTime.now().minusDays(90),
                pageable
        );
    }

    public Referral routeReferral(Long id, Map<String, Object> req) {
        Referral referral = getReferral(id);
        requireStatus(referral, "分流", ReferralStatus.PENDING, ReferralStatus.ROUTING);
        String lane = stringValue(req.get("lane"));
        String triageResult = stringValue(req.get("triageResult"));
        Long targetServiceId = longValue(req.get("targetServiceId"));
        Long coordinatorId = longValue(req.get("coordinatorId"));

        referral.setLane(lane);
        referral.setTargetServiceId(targetServiceId);
        referral.setCoordinatorId(coordinatorId);
        referral.setCoordinatorNote(stringValue(req.get("coordinatorNote")));
        referral.setTriageResult(triageResult);
        referral.setAdviceRequestText(stringValue(req.get("adviceRequestText")));
        referral.setUpdatedAt(LocalDateTime.now());

        // triageResult 优先决定状态：advice_requested / remote_consult 均进入 A&G 流程
        boolean isAdviceFlow = "advice_requested".equalsIgnoreCase(triageResult)
                || "remote_consult".equalsIgnoreCase(triageResult);

        if ("RED".equalsIgnoreCase(lane)) {
            referral.setStatus(ReferralStatus.FAST_TRACKED);
        } else if (isAdviceFlow) {
            referral.setStatus(ReferralStatus.ADVICE_REQUESTED);
        } else if ("YELLOW".equalsIgnoreCase(lane)) {
            referral.setStatus(ReferralStatus.TRIAGING);
        } else if ("GREEN".equalsIgnoreCase(lane)) {
            referral.setStatus(ReferralStatus.DIRECT_BOOKING);
        } else {
            referral.setStatus(ReferralStatus.ROUTING);
        }

        referral = referralRepository.save(referral);
        if ("RED".equalsIgnoreCase(lane)) {
            notificationService.notify("coordinator_default",
                    "紧急转诊工单 " + referral.getReferralNo() + " 已进入快速通道，请立即处理");
        }
        log.info("Referral {} routed lane={} targetServiceId={}", referral.getReferralNo(), lane, targetServiceId);
        return referral;
    }

    public Referral scheduleReferral(Long id, Map<String, Object> req) {
        Referral referral = getReferral(id);
        requireStatus(referral, "预约", ReferralStatus.DIRECT_BOOKING, ReferralStatus.TRIAGING, ReferralStatus.FAST_TRACKED);
        referral.setAppointmentTime(parseDateTime(stringValue(req.get("appointmentTime"))));
        referral.setAppointmentLocation(stringValue(req.get("appointmentLocation")));
        referral.setAssignedSpecialistName(stringValue(req.get("assignedSpecialistName")));
        referral.setPatientNotified(Boolean.TRUE.equals(req.get("patientNotified")) || referral.getPatientNotified());
        referral.setStatus(ReferralStatus.SCHEDULED);
        referral.setUpdatedAt(LocalDateTime.now());
        referral = referralRepository.save(referral);

        if (referral.getPatientKey() != null && !referral.getPatientKey().isBlank()) {
            String location = referral.getAppointmentLocation() != null ? referral.getAppointmentLocation() : "转诊中心";
            notificationService.notify(referral.getPatientKey(), "您的转诊已预约成功，请按时前往：" + location);
            referral.setPatientNotified(true);
            referral.setUpdatedAt(LocalDateTime.now());
            referral = referralRepository.save(referral);
        }
        return referral;
    }

    public Referral markSpecialistDone(Long id, Map<String, Object> req) {
        Referral referral = getReferral(id);
        requireStatus(referral, "标记专科完成", ReferralStatus.SCHEDULED, ReferralStatus.IN_PROGRESS);
        referral.setSpecialistReportJson(stringValue(req.get("specialistReportJson")));
        referral.setSpecialistReportReceivedAt(LocalDateTime.now());
        referral.setGpFollowupScheduled(booleanValue(req.get("gpFollowupScheduled"), referral.getGpFollowupScheduled()));
        referral.setReferralBackDate(parseDate(stringValue(req.get("referralBackDate"))));
        referral.setReferralBackNote(stringValue(req.get("referralBackNote")));
        referral.setPatientNotified(booleanValue(req.get("patientNotified"), referral.getPatientNotified()));
        referral.setStatus(ReferralStatus.SPECIALIST_DONE);
        referral.setUpdatedAt(LocalDateTime.now());
        referral = referralRepository.save(referral);

        // V2.2 规则11: 有条件自动派家医接续任务（evaluate 内部根据三条触发条件决定是否派单）
        followupAutoCreateService.evaluate(referral);
        referral = referralRepository.save(referral);  // 写回 followupTaskId / followupRequired

        if (referral.getDoctorKey() != null && !referral.getDoctorKey().isBlank()) {
            String patientName = notificationService.getPatientName(referral.getPatientKey());
            notificationService.notify(referral.getDoctorKey(),
                    patientName + "专科就诊已完成，诊疗摘要已回传，请安排基层接续管理");
        }
        return referral;
    }

    /**
     * V2.2 规则3 + B5: 协调员改科室（必须双轨 reason_code + reason_text 留痕）。
     */
    public Referral updateDepartment(Long id, Map<String, Object> req) {
        Referral referral = getReferral(id);
        String newDept    = stringValue(req.get("targetDepartment"));
        String reasonCode = stringValue(req.get("reasonCode"));
        String reasonText = stringValue(req.get("reasonText"));
        Long coordinatorId = longValue(req.get("coordinatorId"));

        // B5: 三项缺一不可
        if (newDept == null || newDept.isBlank()
                || reasonCode == null || reasonCode.isBlank()
                || reasonText == null || reasonText.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "改科室必须同时提供 targetDepartment + reasonCode + reasonText 三项");
        }
        if (!ALLOWED_DEPT_REASON_CODES.contains(reasonCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "reasonCode 非法，必须为 SERVICE_MISMATCH / CAPACITY_FULL / BETTER_SPECIALTY / PATIENT_REQUEST / OTHER 之一");
        }

        referral.setTargetDepartment(newDept);
        referral.setDepartmentModified(true);
        referral.setDepartmentModifiedReasonCode(reasonCode);
        referral.setDepartmentModifiedReasonText(reasonText);
        referral.setDepartmentModifiedAt(LocalDateTime.now());
        referral.setDepartmentModifiedBy(coordinatorId);
        referral.setUpdatedAt(LocalDateTime.now());
        log.info("Referral {} department modified to '{}' by coordinator {} reasonCode={}",
                referral.getReferralNo(), newDept, coordinatorId, reasonCode);
        return referralRepository.save(referral);
    }

    public Referral updateFollowup(Long id, Map<String, Object> req) {
        Referral referral = getReferral(id);
        requireStatus(referral, "更新接续", ReferralStatus.SPECIALIST_DONE, ReferralStatus.REFERRING_BACK);
        referral.setGpFollowupScheduled(booleanValue(req.get("gpFollowupScheduled"), referral.getGpFollowupScheduled()));
        referral.setReferralBackDate(parseDate(stringValue(req.get("referralBackDate"))));
        referral.setReferralBackNote(stringValue(req.get("referralBackNote")));
        referral.setPatientNotified(booleanValue(req.get("patientNotified"), referral.getPatientNotified()));
        referral.setUpdatedAt(LocalDateTime.now());
        if (Boolean.TRUE.equals(referral.getGpFollowupScheduled()) || referral.getReferralBackDate() != null) {
            referral.setStatus(ReferralStatus.REFERRING_BACK);
        }
        return referralRepository.save(referral);
    }

    public Referral closeReferral(Long id) {
        Referral referral = getReferral(id);
        requireStatus(referral, "闭环", ReferralStatus.SPECIALIST_DONE, ReferralStatus.REFERRING_BACK);
        List<String> unmet = new ArrayList<>();
        if (referral.getSpecialistReportReceivedAt() == null) {
            unmet.add("专科摘要未回传");
        }
        if (!Boolean.TRUE.equals(referral.getGpFollowupScheduled()) && referral.getReferralBackDate() == null) {
            unmet.add("基层接续未安排");
        }
        if (!Boolean.TRUE.equals(referral.getPatientNotified())) {
            unmet.add("患者未通知");
        }
        if (!Boolean.TRUE.equals(referral.getNextStepAcknowledged())) {
            unmet.add("患者未确认理解下一步");
        }
        if (!unmet.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "闭环条件未满足：" + String.join("、", unmet));
        }
        referral.setStatus(ReferralStatus.CLOSED);
        referral.setClosedAt(LocalDateTime.now());
        referral.setUpdatedAt(LocalDateTime.now());
        return referralRepository.save(referral);
    }

    public List<ServiceDirectory> listServices() {
        return serviceDirectoryRepository.findByIsActiveTrueOrderByDepartmentAscServiceNameAsc();
    }

    public List<ServiceDirectory> listFastTrackServices() {
        return serviceDirectoryRepository.findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc();
    }

    public ServiceDirectory getService(Long id) {
        return serviceDirectoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "服务线不存在: " + id));
    }

    public ServiceDirectory createService(Map<String, Object> req) {
        ServiceDirectory service = new ServiceDirectory();
        applyServiceFields(service, req);
        service.setCreatedAt(LocalDateTime.now());
        service.setUpdatedAt(LocalDateTime.now());
        return serviceDirectoryRepository.save(service);
    }

    public ServiceDirectory updateService(Long id, Map<String, Object> req) {
        ServiceDirectory service = getService(id);
        applyServiceFields(service, req);
        service.setUpdatedAt(LocalDateTime.now());
        return serviceDirectoryRepository.save(service);
    }

    public Map<String, Object> getReferralStats() {
        List<Referral> all = referralRepository.findAll();
        long total = all.size();
        long closed = all.stream().filter(ref -> ReferralStatus.CLOSED.equals(ref.getStatus())).count();
        long scheduled = all.stream().filter(ref -> ref.getAppointmentTime() != null).count();
        long reportReceived = all.stream().filter(ref -> ref.getSpecialistReportReceivedAt() != null).count();
        long fastTrack = all.stream().filter(ref -> ReferralStatus.FAST_TRACKED.equals(ref.getStatus())).count();
        long acknowledged = all.stream().filter(ref -> Boolean.TRUE.equals(ref.getNextStepAcknowledged())).count();

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalReferrals", total);
        stats.put("closedReferrals", closed);
        stats.put("closureRate", total == 0 ? 0 : Math.round(closed * 100.0 / total));
        stats.put("scheduledCount", scheduled);
        stats.put("reportReceivedCount", reportReceived);
        stats.put("reportReceivedRate", scheduled == 0 ? 0 : Math.round(reportReceived * 100.0 / scheduled));
        stats.put("fastTrackCount", fastTrack);
        stats.put("acknowledgedCount", acknowledged);
        return stats;
    }

    private void applyServiceFields(ServiceDirectory service, Map<String, Object> req) {
        String serviceCode = stringValue(req.get("serviceCode"));
        if (serviceCode != null && !serviceCode.isBlank()) {
            service.setServiceCode(serviceCode);
        }
        String serviceName = stringValue(req.get("serviceName"));
        if (serviceName != null && !serviceName.isBlank()) {
            service.setServiceName(serviceName);
        }
        String department = stringValue(req.get("department"));
        if (department != null && !department.isBlank()) {
            service.setDepartment(department);
        }
        service.setHospitalName(fallback(stringValue(req.get("hospitalName")), service.getHospitalName()));
        service.setHospitalLevel(fallback(stringValue(req.get("hospitalLevel")), service.getHospitalLevel()));
        service.setInclusionCriteria(fallback(stringValue(req.get("inclusionCriteria")), service.getInclusionCriteria()));
        service.setExclusionCriteria(fallback(stringValue(req.get("exclusionCriteria")), service.getExclusionCriteria()));
        service.setPrerequisiteExams(fallback(stringValue(req.get("prerequisiteExams")), service.getPrerequisiteExams()));
        service.setMinBookingDays(intValue(req.get("minBookingDays"), service.getMinBookingDays()));
        service.setIsRemoteAvailable(booleanValue(req.get("isRemoteAvailable"), service.getIsRemoteAvailable()));
        service.setDuplicateExamRules(fallback(stringValue(req.get("duplicateExamRules")), service.getDuplicateExamRules()));
        service.setReportSlaHours(intValue(req.get("reportSlaHours"), service.getReportSlaHours()));
        service.setSupportsReferralBack(booleanValue(req.get("supportsReferralBack"), service.getSupportsReferralBack()));
        service.setAcceptanceRulesVersion(fallback(stringValue(req.get("acceptanceRulesVersion")), service.getAcceptanceRulesVersion()));
        service.setSlotReleaseRule(fallback(stringValue(req.get("slotReleaseRule")), service.getSlotReleaseRule()));
        service.setReturnToPrimaryRequired(booleanValue(req.get("returnToPrimaryRequired"), service.getReturnToPrimaryRequired()));
        service.setCapacityBreachPolicy(fallback(stringValue(req.get("capacityBreachPolicy")), service.getCapacityBreachPolicy()));
        service.setScheduleJson(fallback(stringValue(req.get("scheduleJson")), service.getScheduleJson()));
        service.setMaxDailySlots(intValue(req.get("maxDailySlots"), service.getMaxDailySlots()));
        service.setSpecialistPoolJson(fallback(stringValue(req.get("specialistPoolJson")), service.getSpecialistPoolJson()));
        service.setIsFastTrack(booleanValue(req.get("isFastTrack"), service.getIsFastTrack()));
        service.setFastTrackPriority(intValue(req.get("fastTrackPriority"), service.getFastTrackPriority()));
        service.setIsActive(booleanValue(req.get("isActive"), service.getIsActive()));
    }

    private Referral getReferral(Long id) {
        return referralRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "转诊工单不存在: " + id));
    }

    /** 校验工单当前状态是否在允许集合中，不满足则拒绝操作。 */
    private static void requireStatus(Referral referral, String actionName, String... allowed) {
        String current = referral.getStatus();
        if (Arrays.stream(allowed).noneMatch(s -> s.equals(current))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "工单 " + referral.getReferralNo() + " 当前状态为「" + current + "」，无法执行「" + actionName + "」操作");
        }
    }

    private static String stringValue(Object value) {
        return value == null ? null : value.toString();
    }

    private static Long longValue(Object value) {
        if (value == null || value.toString().isBlank()) {
            return null;
        }
        return Long.valueOf(value.toString());
    }

    private static Integer intValue(Object value, Integer fallback) {
        if (value == null || value.toString().isBlank()) {
            return fallback;
        }
        return Integer.valueOf(value.toString());
    }

    private static Boolean booleanValue(Object value, Boolean fallback) {
        if (value == null) {
            return fallback;
        }
        if (value instanceof Boolean booleanValue) {
            return booleanValue;
        }
        return Boolean.parseBoolean(value.toString());
    }

    private static LocalDateTime parseDateTime(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return LocalDateTime.parse(value.replace(" ", "T"));
    }

    private static LocalDate parseDate(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return LocalDate.parse(value);
    }

    private static String fallback(String value, String fallback) {
        return value == null ? fallback : value;
    }
}
