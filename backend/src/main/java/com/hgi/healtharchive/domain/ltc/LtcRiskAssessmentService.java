package com.hgi.healtharchive.domain.ltc;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 长护险风险评估服务
 * 业务规则来源: frontend/rules/11-ltc-risk-plan.md
 *
 * §3 积分模型: fall(6)+asp(6)+pu(6)+clinical(6)+tube(4)+bh(4) = max 32
 * §4 阈值:    RED≥12 / YELLOW 6-11 / BLUE 0-5
 * §2 硬触发:  任一 ht1-ht5 触发 → 强制 RED；有效期内禁止自动降级
 * §5 人工覆盖: 禁止 RED→BLUE 跨两级降级，通过 applyOverride() 写入
 */
@Service
@RequiredArgsConstructor
public class LtcRiskAssessmentService {

    // 硬触发有效期（天），对照 §2 表格
    private static final int HT1_EXPIRY_DAYS = 14;
    private static final int HT2_EXPIRY_DAYS = 14;
    private static final int HT3_EXPIRY_DAYS = 30;
    private static final int HT4_EXPIRY_DAYS = 7;
    private static final int HT5_EXPIRY_DAYS = 30;

    private final LtcRiskAssessmentRepository assessmentRepository;
    private final ObjectMapper objectMapper;

    public LtcRiskAssessment getCurrent(String personaKey) {
        return assessmentRepository.findByPersonaKeyAndIsCurrentTrue(personaKey)
                .orElseThrow(() -> new IllegalArgumentException("未找到评估: " + personaKey));
    }

    public List<LtcRiskAssessment> getHistory(String personaKey) {
        return assessmentRepository.findByPersonaKeyOrderByAssessmentVersionDesc(personaKey);
    }

    @Transactional
    public LtcRiskAssessment create(Map<String, Object> req) {
        String personaKey = String.valueOf(req.get("personaKey"));

        // §3 六维度积分（字段名对照规则原文）
        int fallScore     = intValue(req.get("fallScore"));
        int aspScore      = intValue(req.get("aspScore"));
        int puScore       = intValue(req.get("puScore"));
        int clinicalScore = intValue(req.get("clinicalScore"));
        int tubeScore     = intValue(req.get("tubeScore"));
        int bhScore       = intValue(req.get("bhScore"));  // 行为/认知，非 social

        // §2 五条硬触发（临床定义，不可增删）
        boolean ht1 = boolValue(req.get("ht1RecentFall"));           // 30天内跌倒致骨折/颅脑损伤/急诊
        boolean ht2 = boolValue(req.get("ht2AspirationPneumonia"));  // 90天内误吸性肺炎/严重呛咳住院
        boolean ht3 = boolValue(req.get("ht3PressureSore"));         // III期及以上压疮或快速恶化
        boolean ht4 = boolValue(req.get("ht4VitalUnstable"));        // 生命体征严重不稳定
        boolean ht5 = boolValue(req.get("ht5SoloAdlSevere"));        // 独居+Barthel≤20+无照护者

        boolean anyHardTrigger = ht1 || ht2 || ht3 || ht4 || ht5;
        int total = fallScore + aspScore + puScore + clinicalScore + tubeScore + bhScore;

        // §4 颜色判断（总分上限 32；硬触发优先于积分）
        String riskColor;
        String templateCode;
        if (anyHardTrigger || total >= 12) {
            riskColor    = "RED";
            templateCode = "L4_ENHANCED";
        } else if (total >= 6) {
            riskColor    = "YELLOW";
            templateCode = "L3_STANDARD";
        } else {
            riskColor    = "BLUE";
            templateCode = "L2_BASIC";
        }

        // §6 附加规则（在基础模板上叠加条件触发附加服务）
        List<String> addons = new ArrayList<>();
        if (tubeScore > 0)                 addons.add("tube_care");            // has_tube = true
        if (bhScore >= 2)                  addons.add("cognitive_intervention"); // MMSE<24 = 2pts
        if (puScore >= 2)                  addons.add("pu_care");              // 压疮风险中度以上
        if (ht1 || fallScore >= 3)         addons.add("fall_prevention");       // 近期跌倒或步态不稳

        // 硬触发有效期时间戳
        LocalDateTime now = LocalDateTime.now();

        assessmentRepository.markOldVersionsAsNotCurrent(personaKey);
        int nextVersion = assessmentRepository.findMaxVersion(personaKey) + 1;

        return assessmentRepository.save(LtcRiskAssessment.builder()
                .personaKey(personaKey)
                .assessmentVersion(nextVersion)
                .fallScore(fallScore)
                .aspScore(aspScore)
                .puScore(puScore)
                .clinicalScore(clinicalScore)
                .tubeScore(tubeScore)
                .bhScore(bhScore)
                .ht1RecentFall(ht1)
                .ht1TriggeredAt(ht1 ? now : null)
                .ht1ExpiresAt(ht1 ? now.plusDays(HT1_EXPIRY_DAYS) : null)
                .ht2AspirationPneumonia(ht2)
                .ht2TriggeredAt(ht2 ? now : null)
                .ht2ExpiresAt(ht2 ? now.plusDays(HT2_EXPIRY_DAYS) : null)
                .ht3PressureSore(ht3)
                .ht3TriggeredAt(ht3 ? now : null)
                .ht3ExpiresAt(ht3 ? now.plusDays(HT3_EXPIRY_DAYS) : null)
                .ht4VitalUnstable(ht4)
                .ht4TriggeredAt(ht4 ? now : null)
                .ht4ExpiresAt(ht4 ? now.plusDays(HT4_EXPIRY_DAYS) : null)
                .ht5SoloAdlSevere(ht5)
                .ht5TriggeredAt(ht5 ? now : null)
                .ht5ExpiresAt(ht5 ? now.plusDays(HT5_EXPIRY_DAYS) : null)
                .riskColor(riskColor)
                .baseTemplateCode(templateCode)
                .addonRulesJson(writeJson(addons))
                .assessedBy(String.valueOf(req.getOrDefault("assessedBy", "system")))
                .assessedAt(now)
                .isCurrent(true)
                .build());
    }

    /**
     * 人工覆盖（§5）。
     * 约束：禁止 RED → BLUE 跨两级降级。
     * 有效期过后，前端调用此接口时 overrideColor=null 清除覆盖。
     */
    @Transactional
    public LtcRiskAssessment applyOverride(Long id, Map<String, Object> req) {
        LtcRiskAssessment a = assessmentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("未找到评估: " + id));
        String overrideColor = String.valueOf(req.get("overrideColor"));

        if ("RED".equals(a.getRiskColor()) && "BLUE".equals(overrideColor)) {
            throw new IllegalArgumentException("禁止将 RED 直接降为 BLUE（§5 约束）");
        }

        a.setOriginalColor(a.getRiskColor());
        a.setOverrideColor(overrideColor);
        a.setOverrideExpiryDatetime(localDateTimeValue(req.get("expiryDatetime")));
        a.setOverrideReasonCode(String.valueOf(req.getOrDefault("reasonCode", "")));
        a.setOverrideBy(String.valueOf(req.getOrDefault("overrideBy", "system")));
        a.setOverrideAt(LocalDateTime.now());
        return assessmentRepository.save(a);
    }

    private int intValue(Object value) {
        return value instanceof Number n ? n.intValue() : 0;
    }

    private boolean boolValue(Object value) {
        return value instanceof Boolean b && b;
    }

    private LocalDateTime localDateTimeValue(Object value) {
        if (value instanceof String s && !s.isBlank()) {
            return LocalDateTime.parse(s);
        }
        return null;
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException(e);
        }
    }
}
