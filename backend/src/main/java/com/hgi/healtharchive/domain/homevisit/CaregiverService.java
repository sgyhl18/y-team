package com.hgi.healtharchive.domain.homevisit;

import com.hgi.healtharchive.domain.crossend.ServiceCompletion;
import com.hgi.healtharchive.domain.crossend.ServiceCompletionRepository;
import com.hgi.healtharchive.domain.auth.User;
import com.hgi.healtharchive.domain.auth.UserRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.ltc.LtcCaregiverKpiRepository;
import com.hgi.healtharchive.domain.ltcconfig.LtcServiceItemRepository;
import com.hgi.healtharchive.domain.ltcconfig.LtcSopTemplateRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.resident.ResidentLtcDetailRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class CaregiverService {

    private final HomeVisitRepository homeVisitRepository;
    private final CarePlanRepository carePlanRepository;
    private final CarePlanActionRepository carePlanActionRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final ServiceCompletionRepository serviceCompletionRepository;
    private final ProfileTaskRepository profileTaskRepository;
    private final ResidentLtcDetailRepository residentLtcDetailRepo;
    private final LtcServiceItemRepository serviceItemRepo;
    private final LtcSopTemplateRepository sopTemplateRepo;
    private final VisitActionExecutionRepository executionRepo;
    private final SystemNotificationService notificationService;
    private final CaregiverProfileRepository caregiverProfileRepository;
    private final CaregiverOrderRejectionRepository caregiverOrderRejectionRepository;
    private final CaregiverSupportRequestRepository caregiverSupportRequestRepository;
    private final CaregiverIncidentCallLogRepository caregiverIncidentCallLogRepository;
    private final LtcCaregiverKpiRepository ltcCaregiverKpiRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final UserRepository userRepository;

    public List<Map<String, Object>> getTodayVisits(String caregiverKey) {
        return homeVisitRepository
                .findByCaregiverKeyAndVisitDateOrderByScheduledTimeAsc(caregiverKey, LocalDate.now())
                .stream()
                .filter(visit -> hasAccessibleActions(caregiverKey, visit.getCarePlanId()))
                .map(visit -> enrichVisit(visit, caregiverKey))
                .collect(Collectors.toList());
    }

    public List<Map<String, Object>> getWeekVisits(String caregiverKey) {
        LocalDate today = LocalDate.now();
        return homeVisitRepository
                .findByCaregiverKeyAndVisitDateBetweenOrderByVisitDateAscScheduledTimeAsc(
                        caregiverKey, today.minusDays(7), today)
                .stream()
                .filter(visit -> hasAccessibleActions(caregiverKey, visit.getCarePlanId()))
                .map(visit -> enrichVisit(visit, caregiverKey))
                .collect(Collectors.toList());
    }

    public Map<String, Object> getVisitDetail(String caregiverKey, Long id) {
        HomeVisitRecord r = homeVisitRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Record not found: " + id));
        Map<String, Object> m = enrichVisit(r, caregiverKey);
        List<String> roleTags = roleTags(caregiverKey);
        carePlanRepository.findById(r.getCarePlanId()).ifPresent(cp -> {
            List<Map<String, Object>> actions = carePlanActionRepository
                    .findByCarePlanIdOrderBySequenceNoAsc(cp.getId())
                    .stream().map(a -> {
                        Map<String, Object> am = new LinkedHashMap<>();
                        am.put("id", a.getId());
                        am.put("actionName", a.getActionName());
                        am.put("description", a.getDescription());
                        am.put("sequenceNo", a.getSequenceNo());
                        am.put("serviceCode", a.getServiceCode());
                        am.put("structuredType", a.getStructuredType());
                        if (a.getServiceCode() != null) {
                            serviceItemRepo.findByCode(a.getServiceCode()).ifPresent(si -> {
                                am.put("category", si.getCategory());
                                am.put("requiredRole", si.getRolesJson());
                                am.put("duration", si.getMinDuration());
                                am.put("payer", si.getPayer());
                                am.put("needOrder", si.getNeedOrder());
                                am.put("needConsent", si.getNeedConsent());
                                if (si.getDefaultSopCode() != null) {
                                    sopTemplateRepo.findByCode(si.getDefaultSopCode()).ifPresent(sop ->
                                            am.put("sopStepsJson", sop.getStepsJson()));
                                }
                            });
                        }
                        return am;
                    })
                    .filter(action -> CaregiverRolePermission.canAccess(
                            Objects.toString(action.get("category"), "生活照护"),
                            roleTags))
                    .collect(Collectors.toList());
            m.put("actions", actions);
            m.put("serviceType", cp.getServiceType());
            m.put("ltcLevel", cp.getLtcLevel());
            m.put("frequency", cp.getFrequency());
        });
        return m;
    }

    public Map<String, Object> checkIn(Long id) {
        HomeVisitRecord r = homeVisitRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Record not found: " + id));
        r.setStatus("checked_in");
        r.setCheckedInAt(LocalDateTime.now());
        if (r.getCheckinMethod() == null || r.getCheckinMethod().isBlank()) {
            r.setCheckinMethod("MANUAL");
        }
        homeVisitRepository.save(r);
        return Map.of("id", r.getId(), "status", r.getStatus());
    }

    public Map<String, Object> complete(Long id, String executionJson, String note) {
        HomeVisitRecord r = homeVisitRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Record not found: " + id));
        r.setStatus("completed");
        if (executionJson != null) r.setExecutionJson(executionJson);
        if (note != null) r.setCaregiverNote(note);
        homeVisitRepository.save(r);

        // Build a human-readable summary for the patient's confirmation screen
        String serviceType = carePlanRepository.findById(r.getCarePlanId())
                .map(cp -> cp.getServiceType()).orElse("居家护理服务");
        StringBuilder summary = new StringBuilder(serviceType);
        if (note != null && !note.isBlank()) {
            summary.append("。护理员备注：").append(note);
        }

        // Create a ServiceCompletion record so the patient can confirm the service
        ServiceCompletion sc = new ServiceCompletion();
        sc.setHomeVisitId(r.getId());
        sc.setPatientKey(r.getPatientKey());
        if (r.getCaregiverKey() == null || r.getCaregiverKey().isBlank()) {
            log.warn("HomeVisitRecord {} missing caregiverKey when creating ServiceCompletion", r.getId());
        }
        sc.setDoctorKey(r.getCaregiverKey());
        sc.setServiceSummary(summary.toString());
        sc.setVerificationMethod("on_site");
        sc.setStatus("pending_patient_confirmation");
        sc = serviceCompletionRepository.save(sc);

        // Create a task in the patient's task list prompting them to confirm
        ProfileTask pt = new ProfileTask();
        pt.setPersonaKey(r.getPatientKey());
        pt.setTitle("服务待确认");
        pt.setDescription("护理员已完成" + serviceType + "，请确认本次服务记录");
        pt.setHgiBoost(1);
        pt.setPriority("high");
        pt.setActionType("care_confirm");
        pt.setActionLabel("去确认");
        pt.setCompleted(false);
        pt.setSourceType("caregiver_visit");
        pt.setSourceId(r.getId());
        pt = profileTaskRepository.save(pt);

        sc.setPatientTaskId(pt.getId());
        serviceCompletionRepository.save(sc);

        notificationService.notify(
                r.getPatientKey(),
                "照护师已完成" + serviceType + "服务，请在任务中确认本次服务记录");
        notificationService.notify(
                "admin:default",
                "照护师完成服务：" + r.getPatientKey() + " · " + serviceType + "（访视#" + r.getId() + "）");

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", r.getId());
        result.put("status", r.getStatus());
        result.put("serviceCompletionId", sc.getId());
        result.put("patientTaskId", pt.getId());
        return result;
    }

    @Transactional
    public Map<String, Object> updateAvailability(String caregiverKey, String status, LocalDateTime pausedUntil) {
        String normalized = status == null ? "" : status.trim().toUpperCase();
        if (!"AVAILABLE".equals(normalized) && !"PAUSED".equals(normalized)) {
            throw new IllegalArgumentException("状态仅允许 AVAILABLE 或 PAUSED");
        }
        User user = userRepository.findByUserKey(caregiverKey)
                .orElseThrow(() -> new IllegalArgumentException("Caregiver user not found: " + caregiverKey));
        user.setAvailabilityStatus(normalized);
        user.setPausedUntil("PAUSED".equals(normalized) ? pausedUntil : null);
        userRepository.save(user);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("caregiverKey", caregiverKey);
        result.put("availabilityStatus", user.getAvailabilityStatus());
        result.put("pausedUntil", user.getPausedUntil());
        return result;
    }

    public Map<String, Object> patientConfirm(Long id) {
        HomeVisitRecord r = homeVisitRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Record not found: " + id));
        r.setPatientConfirmed(true);
        r.setPatientConfirmTime(LocalDateTime.now());
        r.setStatus("patient_confirmed");
        homeVisitRepository.save(r);
        return Map.of("id", r.getId(), "status", r.getStatus());
    }

    @Transactional
    public Map<String, Object> startActionExecution(Long visitId, Long actionId) {
        HomeVisitRecord visit = homeVisitRepository.findById(visitId)
                .orElseThrow(() -> new IllegalArgumentException("Visit not found: " + visitId));
        CarePlanAction action = carePlanActionRepository.findById(actionId)
                .orElseThrow(() -> new IllegalArgumentException("Action not found: " + actionId));
        if (!Objects.equals(visit.getCarePlanId(), action.getCarePlanId())) {
            throw new IllegalArgumentException("Action does not belong to visit care plan");
        }

        Optional<VisitActionExecution> existing = executionRepo.findByVisitIdAndActionId(visitId, actionId);
        if (existing.isPresent()) {
            return toExecutionMap(existing.get());
        }

        VisitActionExecution execution = new VisitActionExecution();
        execution.setVisitId(visitId);
        execution.setActionId(actionId);
        execution.setServiceCode(action.getServiceCode());
        execution.setActionName(action.getActionName());
        execution.setStructuredType(action.getStructuredType());
        execution.setStatus("started");
        execution.setStartedAt(LocalDateTime.now());
        execution = executionRepo.save(execution);
        return toExecutionMap(execution);
    }

    @Transactional
    public Map<String, Object> completeActionExecution(
            Long executionId,
            String structuredData,
            String evidenceJson,
            String note,
            Integer durationSec
    ) {
        VisitActionExecution execution = executionRepo.findById(executionId)
                .orElseThrow(() -> new IllegalArgumentException("Execution not found: " + executionId));
        if (!"started".equals(execution.getStatus())) {
            throw new IllegalStateException("Only started execution can be completed");
        }
        execution.setStatus("completed");
        execution.setCompletedAt(LocalDateTime.now());
        execution.setStructuredData(structuredData);
        execution.setEvidenceJson(evidenceJson);
        execution.setCaregiverNote(note);
        execution.setActualDurationSec(durationSec);
        return toExecutionMap(executionRepo.save(execution));
    }

    public List<Map<String, Object>> getVisitExecutions(Long visitId) {
        return executionRepo.findByVisitIdOrderByIdAsc(visitId).stream()
                .map(this::toExecutionMap)
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> skipActionExecution(Long visitId, Long actionId, String reason) {
        HomeVisitRecord visit = homeVisitRepository.findById(visitId)
                .orElseThrow(() -> new IllegalArgumentException("Visit not found: " + visitId));
        CarePlanAction action = carePlanActionRepository.findById(actionId)
                .orElseThrow(() -> new IllegalArgumentException("Action not found: " + actionId));
        if (!Objects.equals(visit.getCarePlanId(), action.getCarePlanId())) {
            throw new IllegalArgumentException("Action does not belong to visit care plan");
        }

        Optional<VisitActionExecution> existing = executionRepo.findByVisitIdAndActionId(visitId, actionId);
        if (existing.isPresent()) {
            VisitActionExecution execution = existing.get();
            if ("completed".equals(execution.getStatus()) || "skipped".equals(execution.getStatus())) {
                return toExecutionMap(execution);
            }
            execution.setStatus("skipped");
            execution.setCompletedAt(LocalDateTime.now());
            execution.setCaregiverNote(reason);
            return toExecutionMap(executionRepo.save(execution));
        }

        VisitActionExecution execution = new VisitActionExecution();
        execution.setVisitId(visitId);
        execution.setActionId(actionId);
        execution.setServiceCode(action.getServiceCode());
        execution.setActionName(action.getActionName());
        execution.setStructuredType(action.getStructuredType());
        execution.setStatus("skipped");
        execution.setStartedAt(LocalDateTime.now());
        execution.setCompletedAt(LocalDateTime.now());
        execution.setCaregiverNote(reason);
        return toExecutionMap(executionRepo.save(execution));
    }

    public List<Map<String, Object>> getPatientVisits(String patientKey) {
        return homeVisitRepository.findByPatientKeyOrderByVisitDateDesc(patientKey)
                .stream().map(visit -> enrichVisit(visit, visit.getCaregiverKey())).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> rejectOrder(Long orderId, String caregiverKey, String reason) {
        HomeVisitRecord visit = homeVisitRepository.findById(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Order not found: " + orderId));
        CaregiverOrderRejection rejection = new CaregiverOrderRejection();
        rejection.setOrderId(orderId);
        rejection.setCaregiverKey(caregiverKey);
        rejection.setReason(reason);
        caregiverOrderRejectionRepository.save(rejection);
        visit.setStatus("REJECTED");
        homeVisitRepository.save(visit);

        LocalDateTime monthStart = LocalDate.now().withDayOfMonth(1).atStartOfDay();
        LocalDateTime nextMonth = monthStart.plusMonths(1);
        long count = caregiverOrderRejectionRepository
                .countByCaregiverKeyAndRejectedAtBetweenAndAutoTimeoutFalse(caregiverKey, monthStart, nextMonth);
        if (count >= 3) {
            notificationService.notify("admin:default", "督导介入提醒：" + caregiverKey + " 本月拒单已达 " + count + " 次");
        }
        return Map.of(
                "orderId", orderId,
                "status", visit.getStatus(),
                "reason", reason,
                "monthlyRejectCount", count);
    }

    @Transactional
    public Map<String, Object> requestSupport(Long visitId, String requestorKey, List<String> scenarios) {
        HomeVisitRecord visit = homeVisitRepository.findById(visitId)
                .orElseThrow(() -> new IllegalArgumentException("Visit not found: " + visitId));
        CaregiverSupportRequest request = new CaregiverSupportRequest();
        request.setVisitId(visitId);
        request.setRequestorKey(requestorKey);
        request.setScenariosJson(String.join(",", scenarios));
        request = caregiverSupportRequestRepository.save(request);

        String institution = caregiverProfileRepository.findByCaregiverKey(requestorKey)
                .map(CaregiverProfile::getInstitution)
                .orElse(null);
        if (institution != null) {
            caregiverProfileRepository.findAll().stream()
                    .filter(profile -> !requestorKey.equals(profile.getCaregiverKey()))
                    .filter(profile -> institution.equals(profile.getInstitution()))
                    .forEach(profile -> notificationService.notify(
                            profile.getCaregiverKey(),
                            "支援请求：" + visit.getPatientKey() + " · " + String.join(" / ", scenarios)));
        }
        eventPublisher.publishEvent(request);
        return Map.of(
                "requestId", request.getId(),
                "visitId", visitId,
                "scenarios", scenarios);
    }

    @Transactional
    public Map<String, Object> acceptSupport(Long visitId, String acceptorKey) {
        CaregiverSupportRequest request = caregiverSupportRequestRepository.findTopByVisitIdOrderByRequestedAtDesc(visitId)
                .orElseThrow(() -> new IllegalArgumentException("Support request not found for visit " + visitId));
        if (request.isBonusAwarded()) {
            throw new IllegalStateException("该任务已有协作加分记录");
        }
        request.setAccepterKey(acceptorKey);
        request.setAcceptedAt(LocalDateTime.now());
        request.setBonusAwarded(true);
        caregiverSupportRequestRepository.save(request);
        applyLtcBonusIfPresent(request.getRequestorKey(), BigDecimal.valueOf(3));
        applyLtcBonusIfPresent(acceptorKey, BigDecimal.valueOf(3));
        notificationService.notify(request.getRequestorKey(), "同伴支援已接受：" + acceptorKey);
        return Map.of(
                "visitId", visitId,
                "acceptorKey", acceptorKey,
                "accepted", true);
    }

    @Transactional
    public Map<String, Object> logCallAttempt(Long incidentId, String caregiverKey, String phone, String relation) {
        CaregiverIncidentCallLog logRecord = new CaregiverIncidentCallLog();
        logRecord.setIncidentId(incidentId);
        logRecord.setCaregiverKey(caregiverKey);
        logRecord.setPhone(phone);
        logRecord.setRelation(relation);
        caregiverIncidentCallLogRepository.save(logRecord);
        return Map.of(
                "incidentId", incidentId,
                "caregiverKey", caregiverKey,
                "phone", phone,
                "relation", relation,
                "logged", true);
    }

    public List<Map<String, Object>> getClients(String caregiverKey) {
        // Get all active care plans for this caregiver, extract unique patients
        List<CarePlan> plans = carePlanRepository.findByCaregiverKeyAndStatus(caregiverKey, "active");
        List<Map<String, Object>> result = plans.stream().map(cp -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", cp.getPatientKey());
            m.put("patientKey", cp.getPatientKey());
            m.put("ltcLevel", cp.getLtcLevel());
            m.put("serviceType", cp.getServiceType());
            m.put("frequency", cp.getFrequency());
            m.put("planStatus", cp.getStatus());
            m.put("planId", cp.getId());
            healthProfileRepository.findByPersonaKey(cp.getPatientKey()).ifPresent(p -> {
                m.put("name", p.getName());
                m.put("phone", p.getPhone());
                m.put("age", p.getBirthDate() != null
                        ? Period.between(p.getBirthDate(), LocalDate.now()).getYears() : 0);
                m.put("gender", "M".equals(p.getGender()) ? "男" : "女");
                m.put("address", p.getAddress() != null ? p.getAddress() : "");
            });
            // Get last visit date
            List<HomeVisitRecord> visits = homeVisitRepository.findByPatientKeyOrderByVisitDateDesc(cp.getPatientKey());
            if (!visits.isEmpty()) {
                m.put("lastServiceDate", visits.get(0).getVisitDate().toString());
                m.put("totalVisits", visits.size());
            }
            return m;
        }).collect(Collectors.toCollection(ArrayList::new));

        // Also include LTC-eligible profiles that aren't in care plans
        Set<String> included = result.stream()
                .map(m -> (String) m.get("id"))
                .collect(Collectors.toSet());

        List<HealthProfile> ltcProfiles = healthProfileRepository.findByIsLtcEligibleTrue();
        for (HealthProfile p : ltcProfiles) {
            if (!included.contains(p.getPersonaKey())) {
                Map<String, Object> client = new LinkedHashMap<>();
                client.put("id", p.getPersonaKey());
                client.put("patientKey", p.getPersonaKey());
                client.put("name", p.getName());
                client.put("phone", p.getPhone() != null ? p.getPhone() : "");
                client.put("age", p.getBirthDate() != null
                        ? Period.between(p.getBirthDate(), LocalDate.now()).getYears() : 0);
                client.put("gender", "M".equals(p.getGender()) ? "男" : "女");
                client.put("address", p.getAddress() != null ? p.getAddress() : "");
                client.put("planStatus", "active");
                client.put("planId", 0);
                client.put("lastServiceDate", null);
                client.put("totalVisits", 0);
                residentLtcDetailRepo.findByPersonaKey(p.getPersonaKey()).ifPresent(ltc -> {
                    client.put("ltcLevel", ltc.getLtcLevel());
                    if (ltc.getRiskTags() != null) {
                        client.put("riskTags", Arrays.asList(ltc.getRiskTags().split(",")));
                    }
                    client.put("emergencyName", ltc.getEmergencyName());
                    client.put("emergencyPhone", ltc.getEmergencyPhone());
                    client.put("emergencyRelation", ltc.getEmergencyRelation());
                    if (ltc.getCarePlanItems() != null) {
                        client.put("careplanItems", Arrays.asList(ltc.getCarePlanItems().split(",")));
                    }
                });
                result.add(client);
            }
        }

        return result;
    }

    private Map<String, Object> enrichVisit(HomeVisitRecord r, String caregiverKey) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("carePlanId", r.getCarePlanId());
        m.put("patientKey", r.getPatientKey());
        m.put("caregiverKey", r.getCaregiverKey());
        m.put("visitDate", r.getVisitDate().toString());
        m.put("scheduledTime", r.getScheduledTime());
        m.put("status", r.getStatus());
        m.put("executionJson", r.getExecutionJson());
        m.put("caregiverNote", r.getCaregiverNote());
        m.put("patientConfirmed", Boolean.TRUE.equals(r.getPatientConfirmed()));
        m.put("patientConfirmTime", r.getPatientConfirmTime() != null ? r.getPatientConfirmTime().toString() : null);
        healthProfileRepository.findByPersonaKey(r.getPatientKey()).ifPresent(p -> {
            m.put("patientName", p.getName());
            m.put("patientPhone", p.getPhone());
            m.put("ltcLevel", p.getLtcLevel());
            m.put("age", p.getBirthDate() != null
                    ? Period.between(p.getBirthDate(), LocalDate.now()).getYears() : null);
        });
        return m;
    }

    private List<String> roleTags(String caregiverKey) {
        return caregiverProfileRepository.findByCaregiverKey(caregiverKey)
                .map(CaregiverRolePermission::normalizeRoleTags)
                .orElse(List.of("CARE", "照护师"));
    }

    private boolean hasAccessibleActions(String caregiverKey, Long carePlanId) {
        List<String> tags = roleTags(caregiverKey);
        return carePlanActionRepository.findByCarePlanIdOrderBySequenceNoAsc(carePlanId).stream().anyMatch(action -> {
            String category = serviceItemRepo.findByCode(action.getServiceCode())
                    .map(item -> item.getCategory())
                    .orElse("生活照护");
            return CaregiverRolePermission.canAccess(category, tags);
        });
    }

    private void applyLtcBonusIfPresent(String caregiverKey, BigDecimal delta) {
        String period = java.time.YearMonth.now().toString();
        ltcCaregiverKpiRepository.findTopByCaregiverKeyAndPeriodOrderByIdDesc(caregiverKey, period)
                .ifPresent(kpi -> {
                    kpi.setScore((kpi.getScore() != null ? kpi.getScore() : BigDecimal.ZERO).add(delta));
                    ltcCaregiverKpiRepository.save(kpi);
                });
    }

    private Map<String, Object> toExecutionMap(VisitActionExecution execution) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", execution.getId());
        result.put("visitId", execution.getVisitId());
        result.put("actionId", execution.getActionId());
        result.put("serviceCode", execution.getServiceCode());
        result.put("actionName", execution.getActionName());
        result.put("structuredType", execution.getStructuredType());
        result.put("status", execution.getStatus());
        result.put("startedAt", execution.getStartedAt() != null ? execution.getStartedAt().toString() : null);
        result.put("completedAt", execution.getCompletedAt() != null ? execution.getCompletedAt().toString() : null);
        result.put("actualDurationSec", execution.getActualDurationSec());
        result.put("structuredData", execution.getStructuredData());
        result.put("evidenceJson", execution.getEvidenceJson());
        result.put("caregiverNote", execution.getCaregiverNote());
        if (execution.getServiceCode() != null) {
            serviceItemRepo.findByCode(execution.getServiceCode()).ifPresent(item -> {
                result.put("category", item.getCategory());
                result.put("plannedDuration", item.getMinDuration());
            });
        }
        return result;
    }
}
