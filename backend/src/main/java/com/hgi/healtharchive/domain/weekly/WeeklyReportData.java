package com.hgi.healtharchive.domain.weekly;

import java.util.List;

/**
 * Aggregated response DTO for the family weekly health report.
 * All nested records are inner types so Jackson serializes the whole tree cleanly.
 */
public record WeeklyReportData(

        String weekLabel,       // e.g. "2025年第08周"
        String dateRange,       // e.g. "2月17日 — 2月23日"
        int    weekNo,

        FamilyHgiSection   familyHgi,
        PersonalSection    personal,
        List<ParentSection>  parents,
        List<MemberSection>  members,
        TasksSection       tasks,
        StatsSection       stats,
        List<AlertSection>   alerts

) {
    // ── Family composite ────────────────────────────────────────────────────
    public record FamilyHgiSection(
            int          score,
            int          change,
            List<Integer> trend,          // oldest → newest, up to 5 weeks
            String       reason,
            int          familyRankPct,   // "超过X%家庭"
            int          totalFamilies,   // city family count
            List<MemberBreakdownItem> memberBreakdown
    ) {}

    public record MemberBreakdownItem(
            String name,
            String emoji,
            int hgi,
            String rTier,
            int baseline,
            double mgmtRate,
            String label
    ) {}

    // ── Personal H/P scores ─────────────────────────────────────────────────
    public record PersonalSection(
            int    h, int p,
            int    hChange, int pChange,
            int    peerPct,
            String peerGroup,
            String hReason,
            String pReason
    ) {}

    // ── Parent speed-report ─────────────────────────────────────────────────
    public record ParentSection(
            String personaKey,
            String name,
            String emoji,
            int    age,
            int    score,
            int    change,
            String status,          // "alert" | "ok"
            String headline,
            String detail,
            int    medTakenDays,    // out of 7
            String navigatePage
    ) {}

    // ── All family members (excl. parents, shown separately) ────────────────
    public record MemberSection(
            String personaKey,
            String name,
            String emoji,
            int    score,
            int    change,
            String highlight,
            String status           // "ok" | "hint" | "alert"
    ) {}

    // ── Task completion ─────────────────────────────────────────────────────
    public record TasksSection(
            int            done,
            int            total,
            List<TaskItem> items
    ) {
        public record TaskItem(
                String  title,
                boolean done,
                int     pts,
                String  navigatePage
        ) {}
    }

    // ── Health achievement stats ─────────────────────────────────────────────
    public record StatsSection(
            long   familySteps,
            int    stepRankPct,
            int    medAdherence,    // 0-100 %
            int    exerciseDays,    // days with steps ≥ 5000
            int    streak,          // consecutive qualifying weeks
            int    caloriesBurned
    ) {}

    // ── Actionable alerts ────────────────────────────────────────────────────
    public record AlertSection(
            String title,
            String desc,
            String urgency,         // "high" | "mid"
            String btn,
            String navigatePage
    ) {}
}
