package com.hgi.healtharchive.domain.crossend;

import com.hgi.healtharchive.domain.appointment.Appointment;
import com.hgi.healtharchive.domain.appointment.AppointmentRepository;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Aggregates real data from 3 sources (vitals, followup_tasks, appointments)
 * into structured ContextualSummaryDto fields.
 * aiNarrative is NOT generated here — delegated to NarrativeClient.
 */
@Component
@RequiredArgsConstructor
public class RealDataAggregator {

    private final VitalMeasurementRepository vitalRepo;
    private final FollowupTaskRepository taskRepo;
    private final AppointmentRepository appointmentRepo;
    private final HealthProfileRepository profileRepo;
    private final HgiScoreRepository hgiScoreRepo;

    public HealthProfile getProfile(String personaKey) {
        return profileRepo.findByPersonaKey(personaKey).orElse(null);
    }

    public AggregatedData aggregate(String personaKey, long since) {
        LocalDate today = LocalDate.now();

        // ── 1. Vitals (recent 14 days for trends, recent 2 days for missed check) ──
        List<VitalMeasurement> recentBp = vitalRepo.findByPersonaKeyAndMetricTypeAndMeasuredAtAfter(
            personaKey, "blood_pressure", LocalDateTime.now().minusDays(14));
        List<VitalMeasurement> recentBg = vitalRepo.findByPersonaKeyAndMetricTypeAndMeasuredAtAfter(
            personaKey, "blood_glucose", LocalDateTime.now().minusDays(14));

        // ── 2. Followup tasks ──
        List<FollowupTask> pendingTasks = taskRepo.findByPatientKeyAndStatusOrderByDueDateAsc(personaKey, "pending");
        List<FollowupTask> upcomingTasks = taskRepo.findByPatientKeyAndStatusAndDueDateBetweenOrderByDueDateAsc(
            personaKey, "pending", today, today.plusDays(7));

        // ── 3. Appointments ──
        List<Appointment> upcomingAppointments = appointmentRepo
            .findByPersonaKeyAndAppointmentDateGreaterThanEqualOrderByAppointmentDateAsc(personaKey, today);

        // ── Build fields ──
        int timeWindowDays = since <= 0 ? 0 : (int) ChronoUnit.DAYS.between(
            Instant.ofEpochMilli(since), Instant.now());

        return new AggregatedData(
            timeWindowDays,
            buildMissedItems(personaKey, recentBp, recentBg, pendingTasks, today),
            buildUpcomingItems(personaKey, upcomingAppointments, upcomingTasks, today),
            buildTrends(personaKey, recentBp, recentBg),
            buildScoreDelta(personaKey),
            buildSuggestedActions(recentBp, recentBg, pendingTasks, upcomingAppointments)
        );
    }

    private ContextualSummaryDto.ScoreDeltaDto buildScoreDelta(String personaKey) {
        ContextualSummaryDto.ScoreDeltaDto dto = new ContextualSummaryDto.ScoreDeltaDto();
        List<HgiScore> history = hgiScoreRepo.findByPersonaKeyOrderByCalculatedAtDesc(personaKey);
        if (history.size() < 2) {
            dto.setHDelta(null);
            dto.setPDelta(null);
            return dto;
        }
        HgiScore current = history.get(0);
        HgiScore previous = history.get(1);
        dto.setHDelta(diff(current.getHScore(), previous.getHScore()));
        dto.setPDelta(diff(current.getPScore(), previous.getPScore()));
        return dto;
    }

    private Integer diff(Integer current, Integer previous) {
        if (current == null || previous == null) {
            return null;
        }
        return current - previous;
    }

    // ── missedItems: vitals not recorded in 2 days + overdue tasks ──────────
    private List<ContextualSummaryDto.MissedItemDto> buildMissedItems(
            String personaKey, List<VitalMeasurement> bp, List<VitalMeasurement> bg,
            List<FollowupTask> pendingTasks, LocalDate today) {

        HealthProfile profile = getProfile(personaKey);
        String displayName = profile != null ? profile.getName() : personaKey;
        List<ContextualSummaryDto.MissedItemDto> items = new ArrayList<>();
        int seq = 1;

        // Blood pressure: no record in last 2 days
        if (!bp.isEmpty()) { // has history → check recency
            LocalDateTime twoDaysAgo = LocalDateTime.now().minusDays(2);
            boolean recentBpExists = bp.stream().anyMatch(v -> v.getMeasuredAt().isAfter(twoDaysAgo));
            if (!recentBpExists) {
                long daysAgo = bp.isEmpty() ? 2 : ChronoUnit.DAYS.between(
                    bp.get(0).getMeasuredAt().toLocalDate(), today);
                items.add(makeMissed("m" + seq++, personaKey, displayName, "vital-missing",
                    "血压连续" + Math.max(daysAgo, 2) + "天未记录", (int) Math.max(daysAgo, 2),
                    "补录", "blood-pressure"));
            }
        }

        // Blood glucose: no record in last 2 days
        if (!bg.isEmpty()) {
            LocalDateTime twoDaysAgo = LocalDateTime.now().minusDays(2);
            boolean recentBgExists = bg.stream().anyMatch(v -> v.getMeasuredAt().isAfter(twoDaysAgo));
            if (!recentBgExists) {
                long daysAgo = bg.isEmpty() ? 2 : ChronoUnit.DAYS.between(
                    bg.get(0).getMeasuredAt().toLocalDate(), today);
                items.add(makeMissed("m" + seq++, personaKey, displayName, "vital-missing",
                    "血糖连续" + Math.max(daysAgo, 2) + "天未记录", (int) Math.max(daysAgo, 2),
                    "补录", "blood-glucose"));
            }
        }

        // Overdue tasks
        for (FollowupTask task : pendingTasks) {
            if (task.getDueDate() != null && task.getDueDate().isBefore(today)) {
                long overdueDays = ChronoUnit.DAYS.between(task.getDueDate(), today);
                String title = task.getDiseaseName() != null
                    ? task.getDiseaseName() + "随访已逾期" + overdueDays + "天"
                    : "随访任务已逾期" + overdueDays + "天";
                items.add(makeMissed("m" + seq++, personaKey, displayName, "followup",
                    title, (int) overdueDays, "查看", "home"));
            }
        }

        return items;
    }

    // ── upcomingItems: appointments + tasks due within 7 days ──────────────
    private List<ContextualSummaryDto.UpcomingItemDto> buildUpcomingItems(
            String personaKey, List<Appointment> appointments,
            List<FollowupTask> upcomingTasks, LocalDate today) {

        HealthProfile profile = getProfile(personaKey);
        String displayName = profile != null ? profile.getName() : personaKey;
        List<ContextualSummaryDto.UpcomingItemDto> items = new ArrayList<>();
        int seq = 1;

        // Appointments
        for (Appointment apt : appointments) {
            if (apt.getAppointmentDate() != null) {
                long daysFromNow = ChronoUnit.DAYS.between(today, apt.getAppointmentDate());
                if (daysFromNow > 7) continue;
                String dateLabel = daysFromNow == 0 ? "今天"
                    : daysFromNow == 1 ? "明天"
                    : daysFromNow == 2 ? "后天"
                    : daysFromNow + "天后";
                String title = apt.getAppointmentTypeName() != null
                    ? apt.getAppointmentTypeName()
                    : apt.getDepartment() + "就诊";
                items.add(makeUpcoming("u" + seq++, personaKey, displayName, "appointment",
                    title, (int) daysFromNow, dateLabel));
            }
        }

        // Followup tasks due within 7 days (not overdue)
        for (FollowupTask task : upcomingTasks) {
            if (task.getDueDate() != null && !task.getDueDate().isBefore(today)) {
                long daysFromNow = ChronoUnit.DAYS.between(today, task.getDueDate());
                String dateLabel = daysFromNow == 0 ? "今天"
                    : daysFromNow == 1 ? "明天"
                    : daysFromNow + "天后";
                String title = task.getDiseaseName() != null
                    ? task.getDiseaseName() + "随访"
                    : "随访任务";
                items.add(makeUpcoming("u" + seq++, personaKey, displayName, "followup",
                    title, (int) daysFromNow, dateLabel));
            }
        }

        return items;
    }

    // ── trends: compare recent 7d vs previous 7d ───────────────────────────
    private List<ContextualSummaryDto.TrendDto> buildTrends(
            String personaKey, List<VitalMeasurement> bp, List<VitalMeasurement> bg) {

        HealthProfile profile = getProfile(personaKey);
        String displayName = profile != null ? profile.getName() : personaKey;
        List<ContextualSummaryDto.TrendDto> trends = new ArrayList<>();
        LocalDateTime sevenDaysAgo = LocalDateTime.now().minusDays(7);

        // BP trend
        if (bp.size() >= 2) {
            List<VitalMeasurement> recent = bp.stream()
                .filter(v -> v.getMeasuredAt().isAfter(sevenDaysAgo)).collect(Collectors.toList());
            List<VitalMeasurement> older = bp.stream()
                .filter(v -> !v.getMeasuredAt().isAfter(sevenDaysAgo)).collect(Collectors.toList());

            if (!recent.isEmpty() && !older.isEmpty()) {
                BigDecimal recentAvg = avgValue1(recent);
                BigDecimal olderAvg = avgValue1(older);
                String dir = computeDirection(recentAvg, olderAvg);
                String value = "up".equals(dir) ? "近7天偏高，需关注"
                    : "down".equals(dir) ? "近7天有所下降"
                    : "近7天稳定";
                trends.add(makeTrend(displayName + "血压", dir, value));
            } else if (!recent.isEmpty()) {
                trends.add(makeTrend(displayName + "血压", "stable", "近期记录正常"));
            }
        }

        // BG trend
        if (bg.size() >= 2) {
            List<VitalMeasurement> recent = bg.stream()
                .filter(v -> v.getMeasuredAt().isAfter(sevenDaysAgo)).collect(Collectors.toList());
            List<VitalMeasurement> older = bg.stream()
                .filter(v -> !v.getMeasuredAt().isAfter(sevenDaysAgo)).collect(Collectors.toList());

            if (!recent.isEmpty() && !older.isEmpty()) {
                BigDecimal recentAvg = avgValue1(recent);
                BigDecimal olderAvg = avgValue1(older);
                String dir = computeDirection(recentAvg, olderAvg);
                String value = "up".equals(dir) ? "近7天偏高，需关注"
                    : "down".equals(dir) ? "近7天有所下降"
                    : "近7天控制达标";
                trends.add(makeTrend(displayName + "血糖", dir, value));
            } else if (!recent.isEmpty()) {
                trends.add(makeTrend(displayName + "血糖", "stable", "近期记录正常"));
            }
        }

        return trends;
    }

    // ── suggestedActions: derived from what's missing/upcoming ──────────────
    private List<ContextualSummaryDto.SuggestedActionDto> buildSuggestedActions(
            List<VitalMeasurement> bp, List<VitalMeasurement> bg,
            List<FollowupTask> pendingTasks, List<Appointment> appointments) {

        List<ContextualSummaryDto.SuggestedActionDto> actions = new ArrayList<>();

        // If BP data exists (patient tracks BP) → suggest recording
        if (!bp.isEmpty()) {
            actions.add(makeAction("记录血压", "blood-pressure", "activity"));
        }
        // If BG data exists → suggest recording
        if (!bg.isEmpty() && actions.size() < 2) {
            actions.add(makeAction("记录血糖", "blood-glucose", "activity"));
        }
        // If upcoming appointment → suggest viewing
        if (!appointments.isEmpty() && actions.size() < 2) {
            actions.add(makeAction("查看预约", "appointment", "calendar"));
        }
        // If pending tasks → suggest viewing
        if (!pendingTasks.isEmpty() && actions.size() < 2) {
            actions.add(makeAction("查看任务", "home", "check"));
        }
        // Default fallback
        if (actions.isEmpty()) {
            actions.add(makeAction("健康档案", "medical-assistant", "activity"));
        }

        return actions;
    }

    // ── Helpers ─────────────────────────────────────────────────────────────

    private BigDecimal avgValue1(List<VitalMeasurement> measurements) {
        return measurements.stream()
            .map(VitalMeasurement::getValue1)
            .filter(Objects::nonNull)
            .reduce(BigDecimal.ZERO, BigDecimal::add)
            .divide(BigDecimal.valueOf(Math.max(measurements.size(), 1)), 1, RoundingMode.HALF_UP);
    }

    private String computeDirection(BigDecimal recent, BigDecimal older) {
        if (older.compareTo(BigDecimal.ZERO) == 0) return "stable";
        BigDecimal change = recent.subtract(older).abs()
            .divide(older, 4, RoundingMode.HALF_UP);
        if (change.doubleValue() < 0.05) return "stable";
        return recent.compareTo(older) > 0 ? "up" : "down";
    }

    private ContextualSummaryDto.MissedItemDto makeMissed(
            String id, String pKey, String pName, String type, String title,
            int daysAgo, String label, String page) {
        var item = new ContextualSummaryDto.MissedItemDto();
        item.setId(id); item.setPersonaKey(pKey); item.setPersonaName(pName);
        item.setType(type); item.setTitle(title); item.setDaysAgo(daysAgo);
        item.setActionLabel(label); item.setActionPage(page);
        return item;
    }

    private ContextualSummaryDto.UpcomingItemDto makeUpcoming(
            String id, String pKey, String pName, String type, String title,
            int daysFromNow, String dateLabel) {
        var item = new ContextualSummaryDto.UpcomingItemDto();
        item.setId(id); item.setPersonaKey(pKey); item.setPersonaName(pName);
        item.setType(type); item.setTitle(title); item.setDaysFromNow(daysFromNow);
        item.setDateLabel(dateLabel);
        return item;
    }

    private ContextualSummaryDto.TrendDto makeTrend(String label, String dir, String value) {
        var t = new ContextualSummaryDto.TrendDto();
        t.setLabel(label); t.setDirection(dir); t.setValue(value);
        return t;
    }

    private ContextualSummaryDto.SuggestedActionDto makeAction(String label, String page, String icon) {
        var a = new ContextualSummaryDto.SuggestedActionDto();
        a.setLabel(label); a.setPage(page); a.setIconType(icon);
        return a;
    }

    // ── Inner record ───────────────────────────────────────────────────────
    public record AggregatedData(
        int timeWindowDays,
        List<ContextualSummaryDto.MissedItemDto> missedItems,
        List<ContextualSummaryDto.UpcomingItemDto> upcomingItems,
        List<ContextualSummaryDto.TrendDto> trends,
        ContextualSummaryDto.ScoreDeltaDto scoreDelta,
        List<ContextualSummaryDto.SuggestedActionDto> suggestedActions
    ) {}
}
