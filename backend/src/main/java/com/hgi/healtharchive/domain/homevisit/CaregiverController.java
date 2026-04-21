package com.hgi.healtharchive.domain.homevisit;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.auth.User;
import com.hgi.healtharchive.domain.auth.UserRepository;
import com.hgi.healtharchive.domain.ltc.LtcCaregiverKpiRepository;
import com.hgi.healtharchive.domain.ltcdispatch.LtcCaregiverRepository;
import com.hgi.healtharchive.domain.workorder.WorkOrderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/caregiver")
@RequiredArgsConstructor
@Slf4j
public class CaregiverController {

    private final CaregiverService caregiverService;
    private final IncidentReportRepository incidentReportRepository;
    private final CaregiverProfileRepository caregiverProfileRepository;
    private final HomeVisitRepository homeVisitRepository;
    private final VisitActionExecutionRepository visitActionExecutionRepository;
    private final LtcCaregiverKpiRepository ltcCaregiverKpiRepository;
    private final LtcCaregiverRepository ltcCaregiverRepository;
    private final WorkOrderService workOrderService;
    private final ServiceTimerService serviceTimerService;
    private final UserRepository userRepository;
    private final ServiceCheckinTokenRepository serviceCheckinTokenRepository;
    private final ServiceCheckinReviewRepository serviceCheckinReviewRepository;
    private final CheckinPhotoStorageService checkinPhotoStorageService;

    private String caregiverKey(Authentication auth) {
        if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
            Object key = details.get("userKey");
            if (key instanceof String userKey && !userKey.isBlank()) {
                return userKey;
            }
        }
        log.warn("MONITOR: caregiverKey extraction failed, auth={}", auth);
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Unable to resolve caregiver key from auth context");
    }

    @GetMapping("/visits")
    public ApiResponse<List<Map<String, Object>>> getTodayVisits(Authentication auth) {
        return ApiResponse.ok(caregiverService.getTodayVisits(caregiverKey(auth)));
    }

    @GetMapping("/visits/week")
    public ApiResponse<List<Map<String, Object>>> getWeekVisits(Authentication auth) {
        return ApiResponse.ok(caregiverService.getWeekVisits(caregiverKey(auth)));
    }

    @GetMapping("/visits/{id}")
    public ApiResponse<Map<String, Object>> getVisitDetail(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok(caregiverService.getVisitDetail(caregiverKey(auth), id));
    }

    @GetMapping("/orders")
    public ApiResponse<List<Map<String, Object>>> getOrders(Authentication auth) {
        return ApiResponse.ok(caregiverService.getWeekVisits(caregiverKey(auth)).stream()
                .filter(visit -> !"COMPLETED".equals(visit.get("status")) && !"SETTLED".equals(visit.get("status")))
                .toList());
    }

    @PostMapping("/visits/{visitId}/executions")
    public ApiResponse<Map<String, Object>> startExecution(
            @PathVariable Long visitId,
            @RequestBody Map<String, Object> body) {
        Number actionId = (Number) body.get("actionId");
        return ApiResponse.ok(caregiverService.startActionExecution(visitId, actionId.longValue()));
    }

    @PatchMapping("/executions/{executionId}/complete")
    public ApiResponse<Map<String, Object>> completeExecution(
            @PathVariable Long executionId,
            @RequestBody Map<String, Object> body) {
        Number durationSec = (Number) body.get("durationSec");
        return ApiResponse.ok(caregiverService.completeActionExecution(
                executionId,
                (String) body.get("structuredData"),
                (String) body.get("evidenceJson"),
                (String) body.get("note"),
                durationSec != null ? durationSec.intValue() : null
        ));
    }

    @GetMapping("/visits/{visitId}/executions")
    public ApiResponse<List<Map<String, Object>>> getVisitExecutions(@PathVariable Long visitId) {
        return ApiResponse.ok(caregiverService.getVisitExecutions(visitId));
    }

    @PostMapping("/visits/{visitId}/executions/skip")
    public ApiResponse<Map<String, Object>> skipExecution(
            @PathVariable Long visitId,
            @RequestBody Map<String, Object> body) {
        Number actionId = (Number) body.get("actionId");
        return ApiResponse.ok(caregiverService.skipActionExecution(
                visitId,
                actionId.longValue(),
                (String) body.get("reason")
        ));
    }

    @PatchMapping("/visits/{id}/checkin")
    public ApiResponse<Map<String, Object>> checkIn(@PathVariable Long id) {
        return ApiResponse.ok(caregiverService.checkIn(id));
    }

    @PatchMapping("/visits/{id}/complete")
    public ApiResponse<Map<String, Object>> complete(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return ApiResponse.ok(caregiverService.complete(id, body.get("executionJson"), body.get("note")));
    }

    @PostMapping("/visits/{visitId}/timer/events")
    public ApiResponse<Map<String, Object>> recordTimerEvent(
            @PathVariable Long visitId,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        Number itemId = (Number) body.get("itemId");
        Number accumulatedSec = (Number) body.get("accumulatedSec");
        ServiceTimerEvent event = serviceTimerService.recordEvent(
                visitId,
                itemId != null ? itemId.longValue() : null,
                Objects.toString(body.get("eventType"), "TICK"),
                accumulatedSec != null ? accumulatedSec.intValue() : 0,
                caregiverKey(auth),
                "caregiver",
                (String) body.get("deviceId"),
                (String) body.get("geolocation"));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", event.getId());
        result.put("visitId", event.getVisitId());
        result.put("itemId", event.getItemId());
        result.put("eventType", event.getEventType());
        result.put("accumulatedSec", event.getAccumulatedSec());
        result.put("createdAt", event.getCreatedAt());
        return ApiResponse.ok(result);
    }

    @GetMapping("/visits/{visitId}/timer/state")
    public ApiResponse<Map<String, Object>> getTimerState(@PathVariable Long visitId) {
        List<ServiceTimerEvent> history = serviceTimerService.getEventHistory(visitId);
        if (history.isEmpty()) {
            return ApiResponse.ok(serviceTimerService.getCurrentState(visitId));
        }
        Map<String, Object> items = new LinkedHashMap<>();
        Map<String, Object> state = new LinkedHashMap<>();
        for (ServiceTimerEvent event : history) {
            if (event.getItemId() != null) {
                items.put(String.valueOf(event.getItemId()), event.getAccumulatedSec());
            }
            state.put("total", event.getAccumulatedSec());
            state.put("current_item", event.getItemId());
            state.put("paused", "PAUSE".equalsIgnoreCase(event.getEventType()));
            state.put("last_updated_at", event.getCreatedAt());
        }
        state.put("items", items);
        return ApiResponse.ok(state);
    }

    @GetMapping("/visits/{visitId}/timer/history")
    public ApiResponse<List<Map<String, Object>>> getTimerHistory(@PathVariable Long visitId) {
        List<Map<String, Object>> history = serviceTimerService.getEventHistory(visitId).stream()
                .map(event -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", event.getId());
                    item.put("visitId", event.getVisitId());
                    item.put("itemId", event.getItemId());
                    item.put("eventType", event.getEventType());
                    item.put("accumulatedSec", event.getAccumulatedSec());
                    item.put("actorId", event.getActorId());
                    item.put("actorRole", event.getActorRole());
                    item.put("deviceId", event.getDeviceId());
                    item.put("geolocation", event.getGeolocation());
                    item.put("createdAt", event.getCreatedAt());
                    return item;
                })
                .toList();
        return ApiResponse.ok(history);
    }

    @GetMapping("/clients")
    public ApiResponse<List<Map<String, Object>>> getClients(Authentication auth) {
        return ApiResponse.ok(caregiverService.getClients(caregiverKey(auth)));
    }

    @GetMapping("/me")
    public ApiResponse<Map<String, Object>> getMe(Authentication auth) {
        String caregiverKey = caregiverKey(auth);
        var profile = caregiverProfileRepository.findByCaregiverKey(caregiverKey)
                .orElseThrow(() -> new IllegalArgumentException("Caregiver not found: " + caregiverKey));
        YearMonth currentMonth = YearMonth.now();
        LocalDate monthStart = currentMonth.atDay(1);
        LocalDate monthEnd = currentMonth.atEndOfMonth();
        long signedCompletedOrders = homeVisitRepository.countByCaregiverKeyAndStatusAndVisitDateBetween(
                caregiverKey, "completed", monthStart, monthEnd);
        long readyToCompleteOrders = homeVisitRepository.countReadyToCompleteVisits(caregiverKey, monthStart, monthEnd);
        long completedOrders = signedCompletedOrders + readyToCompleteOrders;
        long totalOrders = homeVisitRepository.countByCaregiverKeyAndVisitDateBetween(caregiverKey, monthStart, monthEnd);
        String period = currentMonth.toString();
        BigDecimal settledAmount = ltcCaregiverKpiRepository
                .sumPayoutAmountByCaregiverKeyAndPeriodAndStatus(caregiverKey, period, "settled");
        long settledCount = ltcCaregiverKpiRepository.countByCaregiverKeyAndPeriodAndStatus(caregiverKey, period, "settled");
        BigDecimal pendingAmount = ltcCaregiverKpiRepository
                .sumPayoutAmountByCaregiverKeyAndPeriodAndStatus(caregiverKey, period, "pending");
        long pendingCount = ltcCaregiverKpiRepository.countByCaregiverKeyAndPeriodAndStatus(caregiverKey, period, "pending");
        List<HomeVisitRecord> monthVisits = homeVisitRepository
                .findByCaregiverKeyAndVisitDateBetweenOrderByVisitDateAscScheduledTimeAsc(caregiverKey, monthStart, monthEnd);
        List<Long> visitIds = monthVisits.stream().map(HomeVisitRecord::getId).toList();
        List<VisitActionExecution> executions = visitIds.isEmpty()
                ? List.of()
                : visitActionExecutionRepository.findByVisitIdIn(visitIds);
        Optional<com.hgi.healtharchive.domain.ltc.LtcCaregiverKpi> currentKpi = ltcCaregiverKpiRepository
                .findTopByCaregiverKeyAndPeriodOrderByIdDesc(caregiverKey, period);
        BigDecimal kpiScore = currentKpi.map(k -> k.getScore()).orElse(null);
        BigDecimal customerRating = ltcCaregiverRepository.findTopByNameOrderByIdDesc(profile.getName())
                .map(c -> c.getRating())
                .orElse(null);
        int onTimeRate = calculateOnTimeRate(monthVisits, executions);
        int evidenceCompletionRate = calculateEvidenceCompletionRate(monthVisits, executions);
        Double percentile = calculatePercentile(period, kpiScore);
        String grade = deriveGrade(kpiScore);
        BigDecimal monthlyIncome = settledAmount.add(pendingAmount);

        Map<String, Object> profileMap = new java.util.LinkedHashMap<>();
        profileMap.put("caregiverKey", profile.getCaregiverKey());
        profileMap.put("name", profile.getName());
        profileMap.put("phone", profile.getPhone());
        profileMap.put("institution", profile.getInstitution());
        profileMap.put("certLevel", profile.getCertLevel());
        profileMap.put("tags", profile.getTags() != null
                ? java.util.Arrays.stream(profile.getTags().split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList()
                : java.util.List.of());
        profileMap.put("bio", profile.getBio());

        Map<String, Object> summaryKpi = new java.util.LinkedHashMap<>();
        summaryKpi.put("monthlyIncome", monthlyIncome.setScale(2, RoundingMode.HALF_UP));
        summaryKpi.put("completedOrders", completedOrders);
        summaryKpi.put("onTimeRate", onTimeRate);
        summaryKpi.put("qcScore", kpiScore != null ? kpiScore.setScale(1, RoundingMode.HALF_UP) : null);

        Map<String, Object> performanceKpi = new java.util.LinkedHashMap<>();
        performanceKpi.put("overallScore", kpiScore != null ? kpiScore.setScale(1, RoundingMode.HALF_UP) : null);
        performanceKpi.put("grade", grade);
        performanceKpi.put("percentile", percentile != null ? Math.round(percentile) : null);
        performanceKpi.put("serviceCompletionRate", totalOrders > 0
                ? (int) Math.round((completedOrders * 100.0) / totalOrders)
                : 0);
        performanceKpi.put("onTimeArrivalRate", onTimeRate);
        performanceKpi.put("evidenceCompletionRate", evidenceCompletionRate);
        performanceKpi.put("customerRating", customerRating != null
                ? customerRating.setScale(1, RoundingMode.HALF_UP)
                : null);
        performanceKpi.put("settledAmount", settledAmount);
        performanceKpi.put("settledCount", settledCount);
        performanceKpi.put("pendingAmount", pendingAmount);
        performanceKpi.put("pendingCount", pendingCount);

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("profile", profileMap);
        result.put("summaryKpi", summaryKpi);
        result.put("performanceKpi", performanceKpi);
        User user = userRepository.findByUserKey(caregiverKey).orElse(null);
        result.put("availabilityStatus", user != null ? user.getAvailabilityStatus() : "AVAILABLE");
        result.put("pausedUntil", user != null ? user.getPausedUntil() : null);
        return ApiResponse.ok(result);
    }

    @PostMapping("/availability")
    public ApiResponse<Map<String, Object>> updateAvailability(
            @RequestBody AvailabilityRequest body,
            Authentication auth) {
        return ApiResponse.ok(caregiverService.updateAvailability(
                caregiverKey(auth),
                body.status(),
                body.pausedUntil()
        ));
    }

    @PostMapping("/visits/{visitId}/checkin-qr")
    @Transactional
    public ApiResponse<Map<String, Object>> checkinWithQr(
            @PathVariable Long visitId,
            @RequestBody QrCheckinRequest body,
            Authentication auth) {
        ServiceCheckinToken token = serviceCheckinTokenRepository.findByToken(body.token())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "无效的签到码"));
        if (!Objects.equals(token.getVisitId(), visitId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "签到码与服务单不匹配");
        }
        if (token.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "签到码已过期");
        }
        if (token.getUsedAt() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "签到码已使用");
        }
        token.setUsedAt(LocalDateTime.now());
        serviceCheckinTokenRepository.save(token);
        HomeVisitRecord visit = homeVisitRepository.findById(visitId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "服务单不存在"));
        visit.setStatus("checked_in");
        visit.setCheckedInAt(LocalDateTime.now());
        visit.setCheckinMethod("QR_SCAN");
        homeVisitRepository.save(visit);
        return ApiResponse.ok(Map.of(
                "visitId", visitId,
                "status", visit.getStatus(),
                "checkinMethod", visit.getCheckinMethod(),
                "checkedInAt", visit.getCheckedInAt()));
    }

    @PostMapping("/visits/{visitId}/checkin-photo")
    @Transactional
    public ApiResponse<Map<String, Object>> submitCheckinPhoto(
            @PathVariable Long visitId,
            @RequestParam("photo") MultipartFile photo,
            Authentication auth) {
        homeVisitRepository.findById(visitId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "服务单不存在"));
        ServiceCheckinReview review = new ServiceCheckinReview();
        review.setId(UUID.randomUUID().toString());
        review.setVisitId(visitId);
        review.setCaregiverId(caregiverKey(auth));
        review.setPhotoUrl(checkinPhotoStorageService.store(photo, visitId));
        review.setStatus("PENDING_REVIEW");
        review.setSubmittedAt(LocalDateTime.now());
        serviceCheckinReviewRepository.save(review);
        return ApiResponse.ok(Map.of(
                "reviewId", review.getId(),
                "visitId", review.getVisitId(),
                "status", review.getStatus(),
                "submittedAt", review.getSubmittedAt()));
    }

    private int calculateOnTimeRate(List<HomeVisitRecord> visits, List<VisitActionExecution> executions) {
        if (visits.isEmpty()) {
            return 0;
        }
        Map<Long, LocalDateTime> firstStartedAtByVisit = executions.stream()
                .filter(execution -> execution.getStartedAt() != null)
                .collect(java.util.stream.Collectors.toMap(
                        VisitActionExecution::getVisitId,
                        VisitActionExecution::getStartedAt,
                        (left, right) -> left.isBefore(right) ? left : right));
        long measured = visits.stream()
                .filter(visit -> parseScheduledStart(visit).isPresent())
                .count();
        if (measured == 0) {
            return 0;
        }
        long onTime = visits.stream()
                .filter(visit -> parseScheduledStart(visit).isPresent())
                .filter(visit -> {
                    LocalDateTime startedAt = firstStartedAtByVisit.get(visit.getId());
                    if (startedAt == null) {
                        return false;
                    }
                    LocalDateTime scheduledStart = parseScheduledStart(visit).orElse(null);
                    return scheduledStart != null && !startedAt.isAfter(scheduledStart.plusMinutes(30));
                })
                .count();
        return (int) Math.round(onTime * 100.0 / measured);
    }

    private int calculateEvidenceCompletionRate(List<HomeVisitRecord> visits, List<VisitActionExecution> executions) {
        long completedVisits = visits.stream()
                .filter(visit -> "completed".equalsIgnoreCase(visit.getStatus()) || Boolean.TRUE.equals(visit.getPatientConfirmed()))
                .count();
        if (completedVisits == 0) {
            return 0;
        }
        Map<Long, List<VisitActionExecution>> executionsByVisit = executions.stream()
                .collect(java.util.stream.Collectors.groupingBy(VisitActionExecution::getVisitId));
        long evidenceComplete = visits.stream()
                .filter(visit -> "completed".equalsIgnoreCase(visit.getStatus()) || Boolean.TRUE.equals(visit.getPatientConfirmed()))
                .filter(visit -> executionsByVisit.getOrDefault(visit.getId(), List.of()).stream()
                        .filter(execution -> "completed".equalsIgnoreCase(execution.getStatus()))
                        .allMatch(execution -> execution.getEvidenceJson() != null && !execution.getEvidenceJson().isBlank()))
                .count();
        return (int) Math.round(evidenceComplete * 100.0 / completedVisits);
    }

    private Optional<LocalDateTime> parseScheduledStart(HomeVisitRecord visit) {
        if (visit.getScheduledTime() == null || visit.getScheduledTime().isBlank()) {
            return Optional.empty();
        }
        String start = visit.getScheduledTime().split("-")[0].trim();
        try {
            return Optional.of(LocalDateTime.of(
                    visit.getVisitDate(),
                    LocalTime.parse(start, DateTimeFormatter.ofPattern("H:mm"))));
        } catch (Exception ignored) {
            return Optional.empty();
        }
    }

    private Double calculatePercentile(String period, BigDecimal score) {
        if (score == null) {
            return null;
        }
        List<com.hgi.healtharchive.domain.ltc.LtcCaregiverKpi> currentPeriodScores = ltcCaregiverKpiRepository.findByPeriodOrderByCaregiverNameAsc(period);
        if (currentPeriodScores.isEmpty()) {
            return null;
        }
        long lowerCount = currentPeriodScores.stream()
                .map(com.hgi.healtharchive.domain.ltc.LtcCaregiverKpi::getScore)
                .filter(Objects::nonNull)
                .filter(other -> other.compareTo(score) < 0)
                .count();
        return ((lowerCount + 1) * 100.0) / currentPeriodScores.size();
    }

    private String deriveGrade(BigDecimal score) {
        if (score == null) {
            return null;
        }
        double value = score.doubleValue();
        if (value >= 90) return "A级·优秀";
        if (value >= 80) return "B级·良好";
        if (value >= 70) return "C级·达标";
        return "D级·待提升";
    }

    @PostMapping("/incidents")
    @Transactional
    public ApiResponse<IncidentReport> submitIncident(@RequestBody Map<String, Object> body, Authentication auth) {
        IncidentReport report = new IncidentReport();
        report.setCaregiverKey(caregiverKey(auth));
        report.setClientName((String) body.getOrDefault("clientName", "王奶奶"));
        report.setIncidentType((String) body.getOrDefault("incidentType", "其他"));
        report.setSeverity((String) body.getOrDefault("severity", "一般"));
        report.setIncidentTime(resolveIncidentTime((String) body.get("incidentTime")));
        report.setDescription((String) body.get("description"));
        report.setActionsTaken((String) body.get("actionsTaken"));
        Object needSupport = body.get("needSupport");
        report.setNeedSupport(needSupport instanceof Boolean b && b);
        IncidentReport saved = incidentReportRepository.save(report);
        workOrderService.createIncidentOrder(
                saved.getId(),
                saved.getClientName(),
                saved.getIncidentType());
        return ApiResponse.ok(saved);
    }

    @PostMapping("/orders/{orderId}/reject")
    public ApiResponse<Map<String, Object>> rejectOrder(
            @PathVariable Long orderId,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        return ApiResponse.ok(caregiverService.rejectOrder(orderId, caregiverKey(auth), body.get("reason")));
    }

    @PostMapping("/visits/{visitId}/support-request")
    public ApiResponse<Map<String, Object>> requestSupport(
            @PathVariable Long visitId,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        Object scenarios = body.get("scenarios");
        List<String> items = scenarios instanceof List<?> list
                ? list.stream().map(String::valueOf).filter(value -> !value.isBlank()).toList()
                : List.of();
        return ApiResponse.ok(caregiverService.requestSupport(visitId, caregiverKey(auth), items));
    }

    @PostMapping("/visits/{visitId}/support-accept")
    public ApiResponse<Map<String, Object>> acceptSupport(@PathVariable Long visitId, Authentication auth) {
        return ApiResponse.ok(caregiverService.acceptSupport(visitId, caregiverKey(auth)));
    }

    @PostMapping("/incidents/{incidentId}/call-log")
    public ApiResponse<Map<String, Object>> logCallAttempt(
            @PathVariable Long incidentId,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        return ApiResponse.ok(caregiverService.logCallAttempt(
                incidentId,
                caregiverKey(auth),
                body.get("phone"),
                body.get("relation")));
    }

    private LocalDateTime resolveIncidentTime(String rawValue) {
        if (rawValue == null || rawValue.isBlank()) {
            return LocalDateTime.now();
        }
        try {
            if (rawValue.contains("T")) {
                return LocalDateTime.parse(rawValue);
            }
            return LocalDateTime.of(LocalDate.now(), LocalTime.parse(rawValue));
        } catch (DateTimeParseException ex) {
            return LocalDateTime.now();
        }
    }

    private record AvailabilityRequest(String status, LocalDateTime pausedUntil) {}

    private record QrCheckinRequest(String token) {}
}
