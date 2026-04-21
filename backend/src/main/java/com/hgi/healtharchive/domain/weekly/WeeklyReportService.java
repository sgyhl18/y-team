package com.hgi.healtharchive.domain.weekly;

import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.WeekFields;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WeeklyReportService {

    private final HealthProfileRepository profileRepo;
    private final HgiScoreRepository hgiRepo;
    private final VitalMeasurementRepository vitalRepo;
    private final ProfileTaskRepository taskRepo;

    public WeeklyReportData buildReport(String personaKey) {

        // ── 1. Week metadata ──────────────────────────────────────────────────
        LocalDate today = LocalDate.now();
        WeekFields wf = WeekFields.ISO;
        int weekNo    = today.get(wf.weekOfYear());
        int year      = today.get(wf.weekBasedYear());
        LocalDate weekStart = today.with(wf.dayOfWeek(), 1);
        LocalDate weekEnd   = weekStart.plusDays(6);
        DateTimeFormatter mdFmt = DateTimeFormatter.ofPattern("M月d日");
        String weekLabel  = year + "年第" + String.format("%02d", weekNo) + "周";
        String dateRange  = weekStart.format(mdFmt) + " — " + weekEnd.format(mdFmt);

        // ── 2. Load all profiles & build per-member score map ─────────────────
        List<HealthProfile> profiles = resolveFamilyProfiles(personaKey);
        Map<String, List<HgiScore>> scoreMap = new LinkedHashMap<>();
        for (HealthProfile p : profiles) {
            scoreMap.put(p.getPersonaKey(),
                hgiRepo.findByPersonaKeyOrderByCalculatedAtDesc(p.getPersonaKey()));
        }

        // ── 3. Family HGI section ─────────────────────────────────────────────
        List<Integer> latestTotals = scoreMap.values().stream()
            .filter(list -> !list.isEmpty())
            .map(list -> list.get(0).getTotalScore())
            .collect(Collectors.toList());
        int familyScore = latestTotals.isEmpty() ? 0
            : (int) latestTotals.stream().mapToInt(Integer::intValue).average().orElse(0);

        List<Integer> prevTotals = scoreMap.values().stream()
            .map(list -> list.size() >= 2 ? list.get(1).getTotalScore()
                        : (list.isEmpty() ? 0 : list.get(0).getTotalScore()))
            .collect(Collectors.toList());
        int prevFamilyScore = prevTotals.isEmpty() ? familyScore
            : (int) prevTotals.stream().mapToInt(Integer::intValue).average().orElse(familyScore);
        int familyChange = familyScore - prevFamilyScore;

        // Trend: main user's last 5 weekly scores, oldest → newest
        List<Integer> trend = scoreMap.getOrDefault(personaKey, List.of())
            .stream().limit(5).map(HgiScore::getTotalScore).collect(Collectors.toList());
        Collections.reverse(trend);

        // Peer percentile (compare family composite score against all members)
        long belowCount   = hgiRepo.countDistinctPersonasWithLatestScoreLessThan(familyScore);
        long totalPersonas = hgiRepo.countDistinctPersonas();
        int familyRankPct = totalPersonas > 0 ? (int)(belowCount * 100L / totalPersonas) : 50;

        String familyReason = buildFamilyReason(profiles, scoreMap, familyChange);
        List<WeeklyReportData.MemberBreakdownItem> memberBreakdown = buildMemberBreakdown(profiles, scoreMap, personaKey);
        WeeklyReportData.FamilyHgiSection familyHgi = new WeeklyReportData.FamilyHgiSection(
            familyScore, familyChange, trend, familyReason, familyRankPct, (int) totalPersonas, memberBreakdown
        );

        // ── 4. Personal section ───────────────────────────────────────────────
        List<HgiScore> myScores = scoreMap.getOrDefault(personaKey, List.of());
        HgiScore myLatest = myScores.isEmpty() ? null : myScores.get(0);
        HgiScore myPrev   = myScores.size() > 1 ? myScores.get(1) : null;
        int h = myLatest != null ? myLatest.getHScore() : 0;
        int p = myLatest != null ? myLatest.getPScore() : 0;
        int hChange = myPrev != null ? h - myPrev.getHScore() : 0;
        int pChange = myPrev != null ? p - myPrev.getPScore() : 0;
        long personalBelow = hgiRepo.countDistinctPersonasWithLatestScoreLessThan(h);
        int peerPct = totalPersonas > 0 ? (int)(personalBelow * 100L / totalPersonas) : 50;

        HealthProfile myProfile = profileRepo.findByPersonaKey(personaKey).orElse(null);
        String peerGroup = buildPeerGroup(myProfile);
        String hReason   = myLatest != null ? buildHReason(myLatest) : "健康数据待更新";
        String pReason   = myLatest != null && myLatest.getRiskDesc() != null
            ? truncate(myLatest.getRiskDesc(), 24) : "保障评估待完善";
        WeeklyReportData.PersonalSection personal = new WeeklyReportData.PersonalSection(
            h, p, hChange, pChange, peerPct, peerGroup, hReason, pReason
        );

        // ── 5. Parent sections (父亲 / 母亲) ──────────────────────────────────
        List<WeeklyReportData.ParentSection> parents = profiles.stream()
            .filter(prof -> isParentRelation(prof.getRelation()))
            .map(prof -> buildParentSection(prof, scoreMap.getOrDefault(prof.getPersonaKey(), List.of())))
            .collect(Collectors.toList());

        // ── 6. Non-parent member sections ─────────────────────────────────────
        List<WeeklyReportData.MemberSection> members = profiles.stream()
            .filter(prof -> !isParentRelation(prof.getRelation()))
            .map(prof -> {
                List<HgiScore> sc = scoreMap.getOrDefault(prof.getPersonaKey(), List.of());
                HgiScore lat  = sc.isEmpty()        ? null : sc.get(0);
                HgiScore prev = sc.size() > 1       ? sc.get(1) : null;
                int scr    = lat  != null ? lat.getTotalScore()  : 0;
                int change = prev != null ? scr - prev.getTotalScore() : 0;
                return new WeeklyReportData.MemberSection(
                    prof.getPersonaKey(), prof.getName(), emojiFor(prof),
                    scr, change,
                    buildMemberHighlight(prof, lat),
                    buildMemberStatus(prof, change)
                );
            })
            .collect(Collectors.toList());

        // ── 7. Tasks section ──────────────────────────────────────────────────
        List<ProfileTask> allTasks = taskRepo.findByPersonaKeyOrderByPriorityDesc(personaKey);
        long doneCount = allTasks.stream().filter(t -> Boolean.TRUE.equals(t.getCompleted())).count();
        List<WeeklyReportData.TasksSection.TaskItem> taskItems = allTasks.stream()
            .map(t -> new WeeklyReportData.TasksSection.TaskItem(
                t.getTitle(),
                Boolean.TRUE.equals(t.getCompleted()),
                t.getHgiBoost() != null ? t.getHgiBoost() : 1,
                actionTypeToPage(t.getActionType())
            ))
            .collect(Collectors.toList());
        WeeklyReportData.TasksSection tasks = new WeeklyReportData.TasksSection(
            (int) doneCount, allTasks.size(), taskItems
        );

        // ── 8. Stats section ──────────────────────────────────────────────────
        LocalDateTime since        = LocalDateTime.now().minusDays(7);
        LocalDateTime prevWeekSince = LocalDateTime.now().minusDays(14);
        long totalSteps = 0;
        int exerciseDayBits  = 0;
        boolean hadPrevWeekExercise = false;
        for (HealthProfile prof : profiles) {
            List<VitalMeasurement> stepMeasurements = vitalRepo
                .findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(prof.getPersonaKey(), "steps");
            for (VitalMeasurement v : stepMeasurements) {
                if (v.getMeasuredAt() == null || v.getValue1() == null) continue;
                if (v.getMeasuredAt().isAfter(since)) {
                    long steps = v.getValue1().longValue();
                    totalSteps += steps;
                    if (steps >= 5000) {
                        exerciseDayBits |= (1 << v.getMeasuredAt().getDayOfWeek().getValue());
                    }
                }
                if (!hadPrevWeekExercise
                    && v.getMeasuredAt().isAfter(prevWeekSince)
                    && v.getMeasuredAt().isBefore(since)
                    && v.getValue1().compareTo(BigDecimal.valueOf(5000)) >= 0) {
                    hadPrevWeekExercise = true;
                }
            }
        }
        int exerciseDays = Integer.bitCount(exerciseDayBits);
        int streak = exerciseDays >= 3 ? (hadPrevWeekExercise ? 2 : 1) : (hadPrevWeekExercise ? 1 : 0);
        int caloriesBurned = (int)(totalSteps * 0.04);

        // medAdherence: average of all members' latest dimMedicationAdherence (0-100)
        int totalAdherence = 0, adherenceCount = 0;
        for (HealthProfile prof : profiles) {
            List<HgiScore> sc = scoreMap.getOrDefault(prof.getPersonaKey(), List.of());
            if (!sc.isEmpty() && sc.get(0).getDimMedicationAdherence() != null) {
                totalAdherence += sc.get(0).getDimMedicationAdherence();
                adherenceCount++;
            }
        }
        int medAdherence = adherenceCount > 0 ? totalAdherence / adherenceCount : 75;
        WeeklyReportData.StatsSection stats = new WeeklyReportData.StatsSection(
            totalSteps, familyRankPct, medAdherence, exerciseDays, streak, caloriesBurned
        );

        // ── 9. Alerts section ─────────────────────────────────────────────────
        List<WeeklyReportData.AlertSection> alerts = buildAlerts(profiles, scoreMap);

        return new WeeklyReportData(
            weekLabel, dateRange, weekNo,
            familyHgi, personal, parents, members, tasks, stats, alerts
        );
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private List<HealthProfile> resolveFamilyProfiles(String personaKey) {
        if (personaKey != null && personaKey.startsWith("li_")) {
            return profileRepo.findByPersonaKeyStartingWithOrderByIdAsc("li_");
        }
        return profileRepo.findByPersonaKey(personaKey)
            .map(List::of)
            .orElse(List.of());
    }

    private List<WeeklyReportData.MemberBreakdownItem> buildMemberBreakdown(List<HealthProfile> profiles,
                                                                            Map<String, List<HgiScore>> scoreMap,
                                                                            String personaKey) {
        return profiles.stream().map(profile -> {
            HgiScore latest = scoreMap.getOrDefault(profile.getPersonaKey(), List.of()).stream().findFirst().orElse(null);
            int hgi = latest != null && latest.getTotalScore() != null ? latest.getTotalScore() : 0;
            String rTier = toRiskTier(latest);
            int baseline = baselineForTier(rTier);
            double mgmtRate = baseline > 0 ? (double) hgi / baseline : 0.0;
            return new WeeklyReportData.MemberBreakdownItem(
                displayBreakdownName(profile, personaKey),
                emojiFor(profile),
                hgi,
                rTier,
                baseline,
                round2(mgmtRate),
                breakdownLabel(mgmtRate)
            );
        }).collect(Collectors.toList());
    }

    private String buildFamilyReason(List<HealthProfile> profiles,
                                     Map<String, List<HgiScore>> scoreMap, int familyChange) {
        HealthProfile bestMember = null;
        int bestChange = 0;
        for (HealthProfile p : profiles) {
            List<HgiScore> sc = scoreMap.getOrDefault(p.getPersonaKey(), List.of());
            if (sc.size() >= 2) {
                int change = sc.get(0).getTotalScore() - sc.get(1).getTotalScore();
                if (change > bestChange) { bestChange = change; bestMember = p; }
            }
        }
        if (bestMember != null && bestChange > 0) {
            return bestMember.getName() + "本周健康状态明显改善，家庭综合指数"
                + (familyChange >= 0 ? "稳步攀升" : "趋势向好") + "。";
        }
        return familyChange >= 0
            ? "家庭成员整体状态良好，综合健康保障指数较上周提升" + familyChange + "分。"
            : "本周家庭健康任务完成较少，建议积极完成各项健康管理目标。";
    }

    private String buildPeerGroup(HealthProfile profile) {
        if (profile == null || profile.getBirthDate() == null) return "同城用户";
        int age = Period.between(profile.getBirthDate(), LocalDate.now()).getYears();
        int lo = (age / 5) * 5;
        return lo + "-" + (lo + 5) + "岁同城用户";
    }

    private String buildHReason(HgiScore score) {
        Integer med = score.getDimMedicationAdherence();
        Integer stab = score.getDimRecentStability();
        if (med != null && med >= 80) return "用药依从良好，持续健康管理中";
        if (stab != null && stab >= 75) return "近期健康状态稳定";
        return "high".equals(score.getRiskLevel()) ? "健康风险较高，建议加强随访" : "健康状况持续关注中";
    }

    private WeeklyReportData.ParentSection buildParentSection(HealthProfile prof,
                                                              List<HgiScore> scores) {
        HgiScore latest = scores.isEmpty() ? null : scores.get(0);
        HgiScore prev   = scores.size() > 1 ? scores.get(1) : null;
        int score  = latest != null ? latest.getTotalScore() : 0;
        int change = prev   != null ? score - prev.getTotalScore() : 0;

        List<VitalMeasurement> bpList = vitalRepo
            .findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(prof.getPersonaKey(), "blood_pressure");
        boolean bpAlert = bpList.stream().limit(2)
            .anyMatch(v -> v.getValue1() != null
                && v.getValue1().compareTo(BigDecimal.valueOf(140)) > 0);
        String status = (bpAlert || change <= -3) ? "alert" : "ok";

        String headline, detail, navigatePage;
        if (bpAlert && !bpList.isEmpty()) {
            VitalMeasurement top = bpList.get(0);
            int sys = top.getValue1().intValue();
            int dia = top.getValue2() != null ? top.getValue2().intValue() : 0;
            headline = "近期血压偏高，需要关注";
            detail = "最近测量值 " + sys + "/" + dia + " mmHg，建议联系家庭医生评估用药";
            navigatePage = "blood-pressure";
        } else if ("母亲".equals(prof.getRelation()) || "mother".equalsIgnoreCase(prof.getRelation())) {
            List<VitalMeasurement> bgList = vitalRepo
                .findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(prof.getPersonaKey(), "blood_glucose");
            if (!bgList.isEmpty()) {
                headline = "血糖监测正常，规律复查中";
                detail = latest != null && latest.getRiskDesc() != null
                    ? truncate(latest.getRiskDesc(), 30) : "坚持按时服药，按期随访";
                navigatePage = "blood-glucose";
            } else {
                headline = "慢病状态稳定，继续保持";
                detail = latest != null && latest.getRiskDesc() != null
                    ? truncate(latest.getRiskDesc(), 30) : "按时服药，定期随访";
                navigatePage = "appointment";
            }
        } else {
            headline = change < 0 ? "本周健康状态有所波动" : "整体状态稳定";
            detail = latest != null && latest.getRiskDesc() != null
                ? truncate(latest.getRiskDesc(), 30) : "请坚持按时服药，定期随访";
            navigatePage = "appointment";
        }

        int medTakenDays = latest != null && latest.getDimMedicationAdherence() != null
            ? (int) Math.round(latest.getDimMedicationAdherence() / 100.0 * 7) : 5;
        int age = prof.getBirthDate() != null
            ? Period.between(prof.getBirthDate(), LocalDate.now()).getYears() : 0;

        return new WeeklyReportData.ParentSection(
            prof.getPersonaKey(), prof.getName(), emojiFor(prof), age,
            score, change, status, headline, detail, medTakenDays, navigatePage
        );
    }

    private String buildMemberHighlight(HealthProfile prof, HgiScore latest) {
        LocalDateTime since7 = LocalDateTime.now().minusDays(7);
        List<VitalMeasurement> recent = vitalRepo
            .findByPersonaKeyOrderByMeasuredAtDesc(prof.getPersonaKey())
            .stream()
            .filter(v -> v.getMeasuredAt() != null && v.getMeasuredAt().isAfter(since7))
            .collect(Collectors.toList());
        boolean hasBp    = recent.stream().anyMatch(v -> "blood_pressure".equals(v.getMetricType()));
        boolean hasSteps = recent.stream().anyMatch(v -> "steps".equals(v.getMetricType())
            && v.getValue1() != null && v.getValue1().compareTo(BigDecimal.valueOf(5000)) >= 0);
        if (hasBp)    return "血压已记录 ✓";
        if (hasSteps) return "本周步数达标 🏅";
        if ("子女".equals(prof.getRelation()) || "child".equalsIgnoreCase(prof.getRelation())) {
            boolean hasVision = !vitalRepo
                .findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(prof.getPersonaKey(), "vision")
                .isEmpty();
            if (hasVision) return "视力建议定期检查";
        }
        if (latest != null && latest.getDimActiveManagement() != null
            && latest.getDimActiveManagement() >= 75) return "健康管理积极 ✓";
        return "本周健康数据待完善";
    }

    private String buildMemberStatus(HealthProfile prof, int change) {
        if (change <= -5) return "alert";
        boolean hasHighPriority = taskRepo
            .findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(prof.getPersonaKey())
            .stream().anyMatch(t -> "high".equals(t.getPriority()));
        return (change < 0 || hasHighPriority) ? "hint" : "ok";
    }

    private List<WeeklyReportData.AlertSection> buildAlerts(List<HealthProfile> profiles,
                                                            Map<String, List<HgiScore>> scoreMap) {
        List<WeeklyReportData.AlertSection> alerts = new ArrayList<>();
        // 1. Blood pressure alerts for parents
        for (HealthProfile prof : profiles) {
            if (!isParentRelation(prof.getRelation())) continue;
            List<VitalMeasurement> bpList = vitalRepo
                .findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(prof.getPersonaKey(), "blood_pressure");
            boolean bpAlert = bpList.stream().limit(2)
                .anyMatch(v -> v.getValue1() != null
                    && v.getValue1().compareTo(BigDecimal.valueOf(140)) > 0);
            if (bpAlert) {
                alerts.add(new WeeklyReportData.AlertSection(
                    prof.getName() + "血压连续偏高",
                    "近期测量超标，建议本周内联系家庭医生评估是否调整用药方案",
                    "high", "联系家医", "family-doctor"
                ));
            }
        }
        // 2. High-priority tasks with approaching deadlines (across all family members)
        for (HealthProfile prof : profiles) {
            taskRepo.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(prof.getPersonaKey())
                .stream()
                .filter(t -> "high".equals(t.getPriority()) && t.getDeadlineTime() != null)
                .filter(t -> {
                    long daysLeft = Duration.between(LocalDateTime.now(), t.getDeadlineTime()).toDays();
                    return daysLeft >= 0 && daysLeft <= 7;
                })
                .limit(2)
                .forEach(t -> {
                    long daysLeft = Duration.between(LocalDateTime.now(), t.getDeadlineTime()).toDays();
                    String when = daysLeft == 0 ? "今天" : "还剩" + daysLeft + "天";
                    int pts = t.getHgiBoost() != null ? t.getHgiBoost() : 1;
                    alerts.add(new WeeklyReportData.AlertSection(
                        t.getTitle(),
                        "截止日期" + when + "，完成后可提升 HGI +" + pts + "分",
                        "mid",
                        t.getActionLabel() != null ? t.getActionLabel() : "去完成",
                        actionTypeToPage(t.getActionType())
                    ));
                });
        }
        return alerts;
    }

    private String emojiFor(HealthProfile prof) {
        String rel    = prof.getRelation();
        String gender = prof.getGender();
        if ("父亲".equals(rel) || "father".equalsIgnoreCase(rel)) return "👴";
        if ("母亲".equals(rel) || "mother".equalsIgnoreCase(rel)) return "👵";
        if ("子女".equals(rel) || "child".equalsIgnoreCase(rel)) return "F".equals(gender) ? "👧" : "👦";
        if ("spouse".equalsIgnoreCase(rel)) return "F".equals(gender) ? "👩" : "👨";
        return "F".equals(gender) ? "👩" : "👨";
    }

    private boolean isParentRelation(String relation) {
        return "父亲".equals(relation)
            || "母亲".equals(relation)
            || "father".equalsIgnoreCase(relation)
            || "mother".equalsIgnoreCase(relation);
    }

    private String displayBreakdownName(HealthProfile profile, String personaKey) {
        if (Objects.equals(profile.getPersonaKey(), personaKey)) return "我";
        String relation = profile.getRelation();
        if ("father".equalsIgnoreCase(relation)) return "父亲";
        if ("mother".equalsIgnoreCase(relation)) return "母亲";
        if ("spouse".equalsIgnoreCase(relation)) return "妻子";
        if ("child".equalsIgnoreCase(relation)) return "孩子";
        return profile.getName();
    }

    private String toRiskTier(HgiScore score) {
        if (score == null || score.getLayerCode() == null) return "R0";
        return switch (score.getLayerCode()) {
            case "L5" -> "R3";
            case "L4" -> "R3";
            case "L3" -> "R2";
            case "L2", "L1" -> "R1";
            default -> "R0";
        };
    }

    private int baselineForTier(String riskTier) {
        return switch (riskTier) {
            case "R3" -> 56;
            case "R2" -> 68;
            case "R1" -> 80;
            default -> 88;
        };
    }

    private String breakdownLabel(double mgmtRate) {
        if (mgmtRate >= 1.05) return "超出预期";
        if (mgmtRate >= 0.9) return "达标";
        return "待加强";
    }

    private double round2(double value) {
        return BigDecimal.valueOf(value).setScale(3, java.math.RoundingMode.HALF_UP).doubleValue();
    }

    private String actionTypeToPage(String actionType) {
        if (actionType == null) return "appointment";
        return switch (actionType) {
            case "blood_pressure"         -> "blood-pressure";
            case "upload_report"          -> "medical-assistant";
            case "care_confirm"           -> "care-confirm";
            case "exercise"               -> "product-recommendation";
            case "family_doctor"          -> "family-doctor";
            case "followup_questionnaire" -> "followup-task";
            default                       -> "appointment";
        };
    }

    private String truncate(String s, int maxLen) {
        if (s == null) return "";
        return s.length() <= maxLen ? s : s.substring(0, maxLen) + "…";
    }
}
