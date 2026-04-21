package com.hgi.healtharchive.domain.followup;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.common.PageUtil;
import com.hgi.healtharchive.domain.alert.AlertDispatcherService;
import com.hgi.healtharchive.domain.alert.AlertPriority;
import com.hgi.healtharchive.domain.caregap.CareGapInstanceDto;
import com.hgi.healtharchive.domain.kpi.KpiMetric;
import com.hgi.healtharchive.domain.kpi.KpiMetricRepository;
import com.hgi.healtharchive.domain.kpi.KpiScore;
import com.hgi.healtharchive.domain.kpi.KpiScoreItem;
import com.hgi.healtharchive.domain.kpi.KpiScoreItemRepository;
import com.hgi.healtharchive.domain.kpi.KpiScoreRepository;
import com.hgi.healtharchive.domain.kpi.SettlementCalculation;
import com.hgi.healtharchive.domain.kpi.SettlementCalculationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.ArrayList;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.HashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/doctor")
@RequiredArgsConstructor
@Slf4j
public class DoctorController {

    private final DoctorService doctorService;
    private final MessageService messageService;
    private final KpiMetricRepository kpiMetricRepo;
    private final KpiScoreRepository kpiScoreRepo;
    private final KpiScoreItemRepository kpiScoreItemRepo;
    private final SettlementCalculationRepository settlementRepo;
    private final TaskReminderService taskReminderService;
    private final AlertDispatcherService alertDispatcherService;

    private String doctorKey(Authentication auth) {
        if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
            Object key = details.get("userKey");
            if (key instanceof String userKey && !userKey.isBlank()) {
                return userKey;
            }
        }
        log.warn("MONITOR: doctorKey extraction failed, auth={}", auth);
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Unable to resolve doctor key from auth context");
    }

    @GetMapping("/tasks/stats")
    public ApiResponse<Map<String, Object>> getStats(Authentication auth) {
        return ApiResponse.ok(doctorService.getStats(doctorKey(auth)));
    }

    @GetMapping("/me")
    public ApiResponse<Map<String, Object>> getMe(Authentication auth) {
        return ApiResponse.ok(doctorService.getDoctorProfile(doctorKey(auth)));
    }

    @GetMapping("/performance")
    public ApiResponse<Map<String, Object>> getPerformance(
            @RequestParam(required = false) String month,
            Authentication auth) {
        String effectiveMonth = (month == null || month.isBlank()) ? YearMonth.now().toString() : month;
        return ApiResponse.ok(doctorService.getPerformanceStats(doctorKey(auth), effectiveMonth));
    }

    @GetMapping("/settlements/{id}")
    public ApiResponse<Map<String, Object>> getSettlementDetail(
            @PathVariable Long id,
            Authentication auth) {
        return ApiResponse.ok(doctorService.getSettlementDetail(doctorKey(auth), id));
    }

    @GetMapping("/kpi/scores")
    public ApiResponse<List<Map<String, Object>>> getMyKpiScores(Authentication auth) {
        String currentDoctorKey = doctorKey(auth);
        List<Map<String, Object>> scores = kpiScoreRepo.findByDoctorKeyOrderByPeriodMonthDesc(currentDoctorKey).stream()
                .map(score -> Map.<String, Object>of(
                        "periodMonth", score.getPeriodMonth(),
                        "totalScore", score.getTotalScore(),
                        "activeWeight", score.getActiveWeight() != null ? score.getActiveWeight() : 100,
                        "scoreTier", score.getScoreTier() != null ? score.getScoreTier() : "",
                        "settlementMode", score.getSettlementMode() != null ? score.getSettlementMode() : "SHADOW"
                ))
                .toList();
        return ApiResponse.ok(scores);
    }

    @GetMapping("/kpi/scores/{period}/items")
    public ApiResponse<Map<String, Object>> getMyKpiItems(
            @PathVariable String period,
            Authentication auth) {
        String currentDoctorKey = doctorKey(auth);
        // 兼容 "YYYYMM"(如 202604)和 "YYYY-MM"(如 2026-04)两种格式
        String normalizedPeriod = period != null && period.length() == 6 && !period.contains("-")
                ? period.substring(0, 4) + "-" + period.substring(4)
                : period;
        KpiScore score = kpiScoreRepo.findByDoctorKeyAndPeriodMonth(currentDoctorKey, normalizedPeriod)
                .orElse(null);
        if (score == null) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("doctorKey", currentDoctorKey);
            empty.put("period", normalizedPeriod);
            empty.put("totalScore", BigDecimal.ZERO);
            empty.put("rawScore", BigDecimal.ZERO);
            empty.put("activeWeight", 100);
            empty.put("tier", "");
            empty.put("mode", "SHADOW");
            empty.put("items", new ArrayList<>());
            empty.put("rank", null);
            empty.put("totalDoctors", null);
            empty.put("maturity", null);
            return ApiResponse.ok(empty);
        }
        List<KpiScoreItem> items = kpiScoreItemRepo.findByKpiScoreIdOrderByIdAsc(score.getId());
        SettlementCalculation settlement = settlementRepo.findByDoctorKeyAndPeriodMonth(currentDoctorKey, normalizedPeriod).orElse(null);
        Map<String, KpiMetric> metricMap = kpiMetricRepo.findByEnabledTrueOrderByIdAsc().stream()
                .collect(Collectors.toMap(KpiMetric::getMetricCode, metric -> metric));

        List<Map<String, Object>> itemDetails = items.stream().map(item -> {
            KpiMetric metric = metricMap.get(item.getMetricCode());
            Map<String, Object> detail = new HashMap<>();
            detail.put("metricCode", item.getMetricCode());
            detail.put("metricName", metric != null ? metric.getMetricName() : item.getMetricCode());
            detail.put("weight", metric != null ? metric.getWeight() : 0);
            detail.put("rawRate", item.getRawRate());
            detail.put("weightedScore", item.getWeightedScore());
            detail.put("numerator", item.getNumerator());
            detail.put("denominator", item.getDenominator());
            detail.put("detail", item.getDetailJson());
            return detail;
        }).toList();

        int activeWeight = score.getActiveWeight() != null ? score.getActiveWeight() : 100;
        BigDecimal rawScore = score.getRawScore() != null
                ? score.getRawScore()
                : score.getTotalScore().multiply(BigDecimal.valueOf(activeWeight))
                .divide(BigDecimal.valueOf(100), 1, RoundingMode.HALF_UP);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("doctorKey", currentDoctorKey);
        result.put("period", normalizedPeriod);
        result.put("totalScore", score.getTotalScore());
        result.put("rawScore", rawScore);
        result.put("activeWeight", activeWeight);
        result.put("tier", score.getScoreTier() != null ? score.getScoreTier() : "");
        result.put("mode", score.getSettlementMode() != null ? score.getSettlementMode() : "SHADOW");
        result.put("items", itemDetails);
        result.put("rank", settlement != null ? settlement.getRankInPeriod() : null);
        result.put("totalDoctors", settlement != null ? settlement.getTotalDoctors() : null);
        result.put("maturity", settlement != null ? settlement.getMaturityLabel() : null);
        return ApiResponse.ok(result);
    }

    @GetMapping("/{doctorId}/kpi-summary")
    public ApiResponse<Map<String, Object>> getKpiSummary(
            @PathVariable String doctorId,
            Authentication auth) {
        String currentDoctorKey = doctorKey(auth);
        if (!currentDoctorKey.equals(doctorId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Can only view your own KPI summary");
        }
        List<KpiScore> scores = kpiScoreRepo.findByDoctorKeyOrderByPeriodMonthDesc(currentDoctorKey);
        if (scores.isEmpty()) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("doctorId", currentDoctorKey);
            empty.put("currentPeriod", "");
            empty.put("totalScore", BigDecimal.ZERO);
            empty.put("aOutcomeScore", BigDecimal.ZERO);
            empty.put("bCareGapScore", BigDecimal.ZERO);
            empty.put("cTimelinessScore", BigDecimal.ZERO);
            empty.put("dFollowupScore", BigDecimal.ZERO);
            empty.put("eSatisfactionScore", BigDecimal.ZERO);
            empty.put("bonusPoints", BigDecimal.ZERO);
            empty.put("deductionTotal", BigDecimal.ZERO);
            empty.put("deductionItems", List.of());
            empty.put("closureRate", null);
            empty.put("onTimeRate", null);
            empty.put("previousTotalScore", null);
            return ApiResponse.ok(empty);
        }

        KpiScore current = scores.get(0);
        KpiScore previous = scores.size() > 1 ? scores.get(1) : null;
        List<KpiScoreItem> items = kpiScoreItemRepo.findByKpiScoreIdOrderByIdAsc(current.getId());

        // 五维聚合：把 10 个子项按 Dimension 加和
        Map<String, BigDecimal> dimensionScore = new LinkedHashMap<>();
        dimensionScore.put("aOutcome", BigDecimal.ZERO);
        dimensionScore.put("bCareGap", BigDecimal.ZERO);
        dimensionScore.put("cTimeliness", BigDecimal.ZERO);
        dimensionScore.put("dFollowup", BigDecimal.ZERO);
        dimensionScore.put("eSatisfaction", BigDecimal.ZERO);
        for (KpiScoreItem it : items) {
            com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric m =
                    com.hgi.healtharchive.domain.kpi.doctor.DoctorKpiMetric.fromSubCode(it.getMetricCode());
            if (m == null) continue;  // 长护 b1-b5 老数据不混入
            String dimKey = m.dimension().code();
            BigDecimal add = it.getWeightedScore() != null ? it.getWeightedScore() : BigDecimal.ZERO;
            dimensionScore.merge(dimKey, add, BigDecimal::add);
        }

        BigDecimal deductionTotal = items.stream()
                .map(KpiScoreItem::getWeightedScore)
                .filter(java.util.Objects::nonNull)
                .filter(score -> score.compareTo(BigDecimal.ZERO) < 0)
                .map(BigDecimal::abs)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<Map<String, Object>> deductionItems = items.stream()
                .filter(item -> item.getWeightedScore() != null && item.getWeightedScore().compareTo(BigDecimal.ZERO) < 0)
                .map(item -> Map.<String, Object>of(
                        "id", "ded-" + item.getId(),
                        "reason", resolveMetricName(item.getMetricCode()),
                        "points", item.getWeightedScore().abs(),
                        "occurredAt", current.getPeriodMonth() + "-01T00:00:00"))
                .toList();

        // closureRate 取 B1 子项 rawRate；onTimeRate 取 C2 子项 rawRate
        BigDecimal closureRate = items.stream()
                .filter(it -> "b1_gapClosure".equals(it.getMetricCode()))
                .findFirst()
                .map(KpiScoreItem::getRawRate)
                .orElse(null);
        BigDecimal onTimeRate = items.stream()
                .filter(it -> "c2_onTimeCompletion".equals(it.getMetricCode()))
                .findFirst()
                .map(KpiScoreItem::getRawRate)
                .orElse(null);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("doctorId", currentDoctorKey);
        result.put("currentPeriod", current.getPeriodMonth());
        // 芹芹 Q-final 约束 1：对外 totalScore 返归一化后分数（Round 2 最高 100 分，E 不拉低）
        result.put("totalScore", current.getNormalizedScore());
        result.put("rawScore", current.getRawScore());
        result.put("normalizedScore", current.getNormalizedScore());
        result.put("activeWeight", current.getActiveWeight());
        result.put("aOutcomeScore", dimensionScore.get("aOutcome"));
        result.put("bCareGapScore", dimensionScore.get("bCareGap"));
        result.put("cTimelinessScore", dimensionScore.get("cTimeliness"));
        result.put("dFollowupScore", dimensionScore.get("dFollowup"));
        result.put("eSatisfactionScore", dimensionScore.get("eSatisfaction"));
        result.put("bonusPoints", BigDecimal.ZERO);
        result.put("deductionTotal", deductionTotal);
        result.put("deductionItems", deductionItems);
        result.put("closureRate", closureRate);
        result.put("onTimeRate", onTimeRate);
        result.put("previousTotalScore", previous != null ? previous.getNormalizedScore() : null);
        return ApiResponse.ok(result);
    }

    private String resolveMetricName(String metricCode) {
        return switch (metricCode) {
            case "a1_checkCompletion"    -> "关键检查完成率";
            case "a2_evaluableRate"      -> "结果可评估率";
            case "a3_pdc"                -> "用药依从 PDC";
            case "b1_gapClosure"         -> "CARE GAP 关闭率";
            case "b2_gapOverdueClosure"  -> "逾期 Gap 关闭率";
            case "c1_firstResponse"      -> "首响及时率";
            case "c2_onTimeCompletion"   -> "任务按时完成率";
            case "d1_followupCompletion" -> "随访完整率";
            case "d2_followupQuality"    -> "异常处理闭环率";
            case "e_satisfaction"        -> "居民满意度";
            default -> metricCode;
        };
    }

    @GetMapping("/tasks/priority")
    public ApiResponse<List<Map<String, Object>>> getPriorityTasks(Authentication auth) {
        return ApiResponse.ok(doctorService.getPriorityTasks(doctorKey(auth)));
    }

    @GetMapping("/tasks")
    public ApiResponse<Page<Map<String, Object>>> getTasks(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        return ApiResponse.ok(doctorService.getTasks(doctorKey(auth), status, PageUtil.of(page, size)));
    }

    @GetMapping("/care-gaps")
    public ApiResponse<Page<CareGapInstanceDto>> getCareGaps(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        return ApiResponse.ok(doctorService.getCareGaps(doctorKey(auth), PageUtil.of(page, size)));
    }

    @GetMapping("/conversations")
    public ApiResponse<List<Map<String, Object>>> getConversations(Authentication auth) {
        String currentDoctorKey = doctorKey(auth);
        List<Map<String, Object>> conversations = messageService.getDoctorConversations(currentDoctorKey);
        if (conversations.stream().noneMatch(c -> ("system:" + currentDoctorKey).equals(c.get("conversationKey")))) {
            List<Map<String, Object>> systemMessages = messageService.getConversation("system:" + currentDoctorKey);
            if (!systemMessages.isEmpty()) {
                Map<String, Object> latest = systemMessages.get(systemMessages.size() - 1);
                Map<String, Object> systemConversation = new LinkedHashMap<>();
                systemConversation.put("conversationKey", "system:" + currentDoctorKey);
                systemConversation.put("residentKey", "system");
                systemConversation.put("residentName", "系统通知");
                systemConversation.put("isSystem", true);
                systemConversation.put("lastMessage", latest.get("content"));
                systemConversation.put("lastMessageAt", latest.get("createdAt"));
                systemConversation.put("unreadCount", latest.get("status") != null && "SENT".equals(latest.get("status")) ? 1 : 0);
                conversations.add(systemConversation);
                conversations.sort(Comparator.comparing(
                        c -> String.valueOf(c.getOrDefault("lastMessageAt", "")),
                        Comparator.reverseOrder()
                ));
            }
        }
        return ApiResponse.ok(conversations);
    }

    @GetMapping("/notifications")
    public ApiResponse<List<Map<String, Object>>> getNotifications(Authentication auth) {
        return ApiResponse.ok(doctorService.getPushNotifications(doctorKey(auth)));
    }

    @GetMapping("/task-tracking")
    public ApiResponse<List<Map<String, Object>>> getTaskTracking(Authentication auth) {
        return ApiResponse.ok(doctorService.getTaskTracking(doctorKey(auth)));
    }

    @GetMapping("/team")
    public ApiResponse<Map<String, Object>> getTeam(Authentication auth) {
        return ApiResponse.ok(doctorService.getTeamInfo(doctorKey(auth)));
    }

    @PatchMapping("/tasks/{id}")
    public ApiResponse<Map<String, Object>> updateTask(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return ApiResponse.ok(doctorService.updateTask(id, body.get("status"), body.get("callNote")));
    }

    @PostMapping("/tasks/{id}/remind")
    public ApiResponse<Map<String, Object>> sendTaskReminder(@PathVariable Long id) {
        return ApiResponse.ok(taskReminderService.sendReminder(id));
    }

    @PostMapping("/tasks/{id}/reminder-ack")
    public ApiResponse<Map<String, Object>> acknowledgeTaskReminder(@PathVariable Long id) {
        taskReminderService.acknowledge(id);
        return ApiResponse.ok(Map.of("taskId", id, "acknowledged", true));
    }

    @GetMapping("/patients/{key}")
    public ApiResponse<Map<String, Object>> getPatient(@PathVariable String key) {
        return ApiResponse.ok(doctorService.getPatient(key));
    }

    @GetMapping("/patients/{key}/costs")
    public ApiResponse<Map<String, Object>> getPatientCosts(@PathVariable String key) {
        return ApiResponse.ok(doctorService.getPatientCosts(key));
    }

    @GetMapping("/patients/{key}/medications")
    public ApiResponse<List<Map<String, Object>>> getPatientMeds(@PathVariable String key) {
        return ApiResponse.ok(doctorService.getPatientMeds(key));
    }

    @GetMapping("/rules")
    public ApiResponse<List<Map<String, Object>>> getRules() {
        return ApiResponse.ok(doctorService.getRules());
    }

    // GET /doctor/tasks/answers?patientKey=... — return tasks that have questionnaire answers
    @GetMapping("/tasks/answers")
    public ApiResponse<List<Map<String, Object>>> getAnswers(
            @RequestParam(required = false) String patientKey,
            Authentication auth) {
        return ApiResponse.ok(doctorService.getFollowupAnswers(doctorKey(auth), patientKey));
    }

    @GetMapping("/residents")
    public ApiResponse<Page<Map<String, Object>>> getResidents(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        return ApiResponse.ok(doctorService.getResidents(doctorKey(auth), keyword, PageUtil.of(page, size)));
    }

    @PostMapping("/residents/{personaKey}/alert")
    public ApiResponse<Void> sendResidentAlert(@PathVariable String personaKey,
                                               @RequestBody AlertRequest request) {
        if (request.priority() == null) {
            throw new IllegalArgumentException("告警优先级不可为空，请医生明确选择");
        }
        alertDispatcherService.dispatch(personaKey, request.priority(), request.message());
        return ApiResponse.ok(null);
    }

    @PostMapping("/batch-notify")
    public ApiResponse<Map<String, Object>> batchNotify(
            @RequestBody Map<String, Object> request,
            Authentication auth) {
        return ApiResponse.ok(doctorService.batchNotify(doctorKey(auth), request));
    }

    public record AlertRequest(String message, AlertPriority priority) {}
}
