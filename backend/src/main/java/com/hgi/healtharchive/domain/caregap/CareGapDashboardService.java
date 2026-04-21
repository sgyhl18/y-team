package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * M-25 Care Gap 看板三维聚合服务
 * 业务规则来源: frontend/rules/08-caregap-engine.md
 *
 * 三维: (diseaseCategory × gapType × colorStatus)
 *   diseaseCategory: HTN | DM | COMBO | LIPID | CVD  (§2 CareGapDef.diseaseCategory)
 *   gapType:         OUTCOME | PROCESS | SCREENING | CLOSURE  (§3 GapType 枚举)
 *   colorStatus:     RED(OVERDUE) | YELLOW(DUE) | BLUE(其他活跃)
 *
 * 过滤规则: 仅聚合活跃实例，排除 CLOSED 和 EXEMPT (§8 状态机)
 */
@Service
@RequiredArgsConstructor
public class CareGapDashboardService {

    private final CareGapDashboardSnapshotRepository snapshotRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;

    public Map<String, Object> getLatest() {
        LocalDateTime latest = snapshotRepository.findLatestSnapshotTime().orElse(null);
        Map<String, Object> result = new LinkedHashMap<>();
        if (latest == null) {
            result.put("snapshotAt", LocalDateTime.now());
            result.put("rows", new ArrayList<>());
        } else {
            result.put("snapshotAt", latest);
            result.put("rows", snapshotRepository.findAllBySnapshotAt(latest));
        }
        return result;
    }

    @Transactional
    public Map<String, Object> forceRefresh() {
        aggregateNow();
        return getLatest();
    }

    @Transactional
    public void aggregateNow() {
        LocalDateTime now = LocalDateTime.now();

        // §8 状态机: 排除终态 CLOSED 和 EXEMPT，只聚合活跃实例
        Map<String, List<CareGapInstance>> groups = careGapInstanceRepository.findAll().stream()
                .filter(instance -> {
                    String s = instance.getStatus();
                    return !"CLOSED".equals(s) && !"EXEMPT".equals(s);
                })
                .collect(Collectors.groupingBy(instance ->
                        diseaseCategory(instance) + "|" + gapType(instance) + "|" + colorStatus(instance)));

        for (Map.Entry<String, List<CareGapInstance>> entry : groups.entrySet()) {
            String[] parts = entry.getKey().split("\\|", -1);
            List<CareGapInstance> values = entry.getValue();
            int avgAgeDays = (int) Math.round(values.stream()
                    .filter(v -> v.getDueDate() != null)
                    .mapToLong(v -> Math.abs(ChronoUnit.DAYS.between(v.getDueDate(), LocalDate.now())))
                    .average()
                    .orElse(0));
            snapshotRepository.save(CareGapDashboardSnapshot.builder()
                    .diseaseCategory(parts[0])   // HTN | DM | COMBO | LIPID | CVD
                    .gapType(parts[1])            // OUTCOME | PROCESS | SCREENING | CLOSURE
                    .colorStatus(parts[2])        // RED | YELLOW | BLUE
                    .instanceCount(values.size())
                    .uniqueUsers((int) values.stream().map(CareGapInstance::getPersonaKey).distinct().count())
                    .avgAgeDays(avgAgeDays)
                    .snapshotAt(now)
                    .build());
        }
    }

    @Scheduled(cron = "0 */15 * * * *")
    public void scheduledAggregate() {
        aggregateNow();
    }

    /**
     * §2 diseaseCategory: 从 gapCode 前缀派生规范枚举值
     * 合法值: HTN | DM | COMBO | LIPID | CVD  (原代码编造了 CHD/COPD/STROKE/MIXED)
     */
    private String diseaseCategory(CareGapInstance instance) {
        String code = instance.getGapCode() == null ? "" : instance.getGapCode().toUpperCase();
        if (code.startsWith("HTN_"))   return "HTN";
        if (code.startsWith("DM_"))    return "DM";
        if (code.startsWith("LIPID_")) return "LIPID";
        if (code.startsWith("CVD_"))   return "CVD";
        if (code.startsWith("COMBO_")) return "COMBO";
        return "COMBO"; // 默认归入 COMBO（HTN+DM 联合类规则）
    }

    /**
     * §3 GapType 枚举: 从 gapCode 后缀派生
     * OUTCOME  → 结局指标缺口（血压未达标、HbA1c>8%）
     * PROCESS  → 过程指标缺口（超期未随访、未开降压药）
     * SCREENING→ 筛查缺口（未做检查、眼底未查）
     * CLOSURE  → 闭环管理缺口（转诊后无回访）
     *
     * 注: 理想实现应 JOIN care_gap_defs.gap_type，当前以 gapCode 后缀模式作近似
     */
    private String gapType(CareGapInstance instance) {
        String code = instance.getGapCode() == null ? "" : instance.getGapCode().toUpperCase();
        // OUTCOME: 结局/达标类
        if (code.contains("_CTRL") || code.contains("_GOAL") || code.contains("_RATE")
                || code.contains("_HBA1C_CTRL") || code.contains("_BP_CTRL")) {
            return "OUTCOME";
        }
        // CLOSURE: 闭环/转诊类
        if (code.contains("_REFERRAL") || code.contains("_CLOSE") || code.contains("_TRANSFER")) {
            return "CLOSURE";
        }
        // SCREENING: 筛查/检查缺失类
        if (code.contains("_MISSING") || code.contains("_SCREEN") || code.contains("_ECG")
                || code.contains("_FUNDUS") || code.contains("_UACR") || code.contains("_RENAL")
                || code.contains("_FOOT") || code.contains("_CAROTID") || code.contains("_LAB")
                || code.contains("_CHECK")) {
            return "SCREENING";
        }
        // PROCESS: 过程/随访/用药类（默认）
        return "PROCESS";
    }

    /**
     * colorStatus 从实例状态派生
     * OVERDUE → RED, DUE → YELLOW, 其他活跃 → BLUE
     */
    private String colorStatus(CareGapInstance instance) {
        return switch (instance.getStatus()) {
            case "OVERDUE" -> "RED";
            case "DUE"     -> "YELLOW";
            default        -> "BLUE";
        };
    }
}
