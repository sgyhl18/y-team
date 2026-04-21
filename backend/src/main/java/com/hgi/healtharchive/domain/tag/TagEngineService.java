package com.hgi.healtharchive.domain.tag;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.auth.User;
import com.hgi.healtharchive.domain.auth.UserRepository;
import com.hgi.healtharchive.domain.claims.ClaimRepository;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * D-16 人群标签引擎（双轨: 事件触发 + 夜间全量）
 * 标签定义来源: s50-d16-tag-engine-dual-track.md（设计文档7条规则）
 *
 * 标签列表:
 *   chronic          — 慢病患者（isChronicDisease=true）
 *   ltc_eligible     — 长护险资格（isLtcEligible=true）
 *   abnormal_7d      — 近7天指标异常（血压>140/90 或 血糖>10.0 或 <3.9）
 *   annual_oop_high  — 年度自付>10000元
 *   high_risk_unvisited — 慢病患者 + 有OVERDUE CARE GAP（近似代替 R3+未随访>30天）
 */
@Service
@RequiredArgsConstructor
public class TagEngineService {

    // 异常血压阈值（WHO/中国高血压防治指南）
    private static final BigDecimal BP_SYSTOLIC_HIGH  = BigDecimal.valueOf(140);
    private static final BigDecimal BP_DIASTOLIC_HIGH = BigDecimal.valueOf(90);
    // 异常血糖阈值（高血糖/低血糖临床标准）
    private static final BigDecimal BG_HIGH = BigDecimal.valueOf(10.0);
    private static final BigDecimal BG_LOW  = BigDecimal.valueOf(3.9);

    private final UserRepository userRepository;
    private final UserTagChangeLogRepository userTagChangeLogRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final VitalMeasurementRepository vitalMeasurementRepository;
    private final ClaimRepository claimRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final ObjectMapper objectMapper;

    public List<String> computeTags(String personaKey) {
        Set<String> tags = new LinkedHashSet<>();
        LocalDateTime sevenDaysAgo = LocalDateTime.now().minusDays(7);

        // ── 规则 5/6: chronic + ltc_eligible（从 HealthProfile 读取）────────────
        AtomicBoolean isChronic = new AtomicBoolean(false);
        healthProfileRepository.findByPersonaKey(personaKey).ifPresent(profile -> {
            if (Boolean.TRUE.equals(profile.getIsChronicDisease())) {
                tags.add("chronic");
                isChronic.set(true);
            }
            if (Boolean.TRUE.equals(profile.getIsLtcEligible())) {
                tags.add("ltc_eligible");
            }
        });

        // ── 规则 2: abnormal_7d（近7天有异常指标值）──────────────────────────────
        // 修正: 原代码只检查 BP 测量是否存在，未判断是否异常
        // 血压: value1=收缩压, value2=舒张压; 血糖: value1=血糖值
        boolean hasAbnormalBp = vitalMeasurementRepository
                .findByPersonaKeyAndMetricTypeAndMeasuredAtAfter(personaKey, "blood_pressure", sevenDaysAgo)
                .stream().anyMatch(v ->
                        (v.getValue1() != null && v.getValue1().compareTo(BP_SYSTOLIC_HIGH)  > 0) ||
                        (v.getValue2() != null && v.getValue2().compareTo(BP_DIASTOLIC_HIGH) > 0));

        boolean hasAbnormalBg = vitalMeasurementRepository
                .findByPersonaKeyAndMetricTypeAndMeasuredAtAfter(personaKey, "blood_glucose", sevenDaysAgo)
                .stream().anyMatch(v ->
                        v.getValue1() != null &&
                        (v.getValue1().compareTo(BG_HIGH) > 0 || v.getValue1().compareTo(BG_LOW) < 0));

        if (hasAbnormalBp || hasAbnormalBg) {
            tags.add("abnormal_7d");
        }

        // ── 规则 3: annual_oop_high（年度自付>10000）────────────────────────────
        boolean annualOopHigh = claimRepository.findByPersonaKeyAndClaimDateGreaterThanEqual(personaKey, LocalDate.now().minusDays(365))
                .stream()
                .map(c -> c.getSelfPaid())
                .filter(v -> v != null)
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add)
                .compareTo(java.math.BigDecimal.valueOf(10000)) > 0;
        if (annualOopHigh) {
            tags.add("annual_oop_high");
        }

        // ── 规则 1: high_risk_unvisited（慢病患者 + 有OVERDUE缺口）──────────────
        // 修正: 原代码只检查是否有 OVERDUE gap（任何患者都可能触发）
        // 设计文档要求: R3 + 未随访 > 30天（近似实现: 慢病 + OVERDUE gap 双条件）
        if (isChronic.get()) {
            boolean hasOverdueGap = careGapInstanceRepository.findByPersonaKey(personaKey)
                    .stream().anyMatch(g -> "OVERDUE".equals(g.getStatus()));
            if (hasOverdueGap) {
                tags.add("high_risk_unvisited");
            }
        }

        return new ArrayList<>(tags);
    }

    @Transactional
    public void applyTagsWithLog(String personaKey, List<String> newTags, String triggerSource, Object triggerPayload) {
        User user = userRepository.findByUserKey(personaKey)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + personaKey));
        List<String> oldTags = parseTags(user.getTagsJson());
        Set<String> added = new LinkedHashSet<>(newTags);
        added.removeAll(oldTags);
        Set<String> removed = new LinkedHashSet<>(oldTags);
        removed.removeAll(newTags);

        for (String tag : added) {
            userTagChangeLogRepository.save(buildLog(personaKey, "ADDED", tag, triggerSource, triggerPayload));
        }
        for (String tag : removed) {
            userTagChangeLogRepository.save(buildLog(personaKey, "REMOVED", tag, triggerSource, triggerPayload));
        }
        user.setTagsJson(writeJson(newTags));
        userRepository.save(user);
    }

    private UserTagChangeLog buildLog(String personaKey, String changeType, String tagValue, String triggerSource, Object triggerPayload) {
        return UserTagChangeLog.builder()
                .personaKey(personaKey)
                .changeType(changeType)
                .tagValue(tagValue)
                .triggerSource(triggerSource)
                .triggerPayloadJson(writeJson(triggerPayload))
                .build();
    }

    private List<String> parseTags(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
        } catch (JsonProcessingException e) {
            return List.of();
        }
    }

    private String writeJson(Object value) {
        if (value == null) return null;
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException(e);
        }
    }
}
