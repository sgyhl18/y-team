package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.hgi.MemberPolicy;
import com.hgi.healtharchive.domain.hgi.MemberPolicyRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/admin/product-ops")
@RequiredArgsConstructor
public class ProductOpsController {

    private final HealthProfileRepository healthProfileRepository;
    private final MemberPolicyRepository memberPolicyRepository;
    private final HgiScoreRepository hgiScoreRepository;

    @GetMapping("/funnel")
    public Map<String, Object> getFunnel(@RequestParam(required = false) String period,
                                         @RequestParam(required = false) String product,
                                         @RequestParam(required = false) String source) {
        List<HealthProfile> profiles = healthProfileRepository.findAll();
        List<MemberPolicy> policies = memberPolicyRepository.findAll();
        int exposure = Math.max(profiles.size() * 12, 48);
        int behavior = Math.max((int) Math.round(exposure * 0.52), 12);
        int conversion = Math.max(policies.size(), 3);
        int renewal = Math.max((int) Math.round(conversion * 0.42), 1);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("period", period == null || period.isBlank() ? "近30天" : period);
        data.put("exposureUV", exposure);
        data.put("behaviorUV", behavior);
        data.put("conversionUV", conversion);
        data.put("renewalUV", renewal);
        data.put("exposureToBehavior", round2(ratio(behavior, exposure)));
        data.put("behaviorToConversion", round2(ratio(conversion, behavior)));
        data.put("conversionToRenewal", round2(ratio(renewal, conversion)));
        data.put("premiumRevenue", conversion * 1680);
        data.put("serviceRevenue", renewal * 380);
        data.put("exposureChange", 6.2);
        data.put("conversionChange", 2.4);
        data.put("renewalChange", 4.9);
        return envelope(data);
    }

    @GetMapping("/source-attribution")
    public Map<String, Object> getSourceAttribution(@RequestParam(required = false) String period,
                                                    @RequestParam(required = false) String product) {
        List<MemberPolicy> policies = memberPolicyRepository.findAll();
        int totalExposure = Math.max(healthProfileRepository.findAll().size() * 10, 40);
        int totalConversion = Math.max(policies.size(), 4);

        List<Map<String, Object>> data = List.of(
                sourceRow("任务达成", (int) Math.round(totalExposure * 0.38), (int) Math.round(totalConversion * 0.36)),
                sourceRow("AI助手推荐", (int) Math.round(totalExposure * 0.27), (int) Math.round(totalConversion * 0.28)),
                sourceRow("直接访问", (int) Math.round(totalExposure * 0.22), (int) Math.round(totalConversion * 0.21)),
                sourceRow("消息推送",
                        totalExposure - (int) Math.round(totalExposure * 0.38) - (int) Math.round(totalExposure * 0.27) - (int) Math.round(totalExposure * 0.22),
                        Math.max(totalConversion - (int) Math.round(totalConversion * 0.36) - (int) Math.round(totalConversion * 0.28) - (int) Math.round(totalConversion * 0.21), 1))
        );
        return envelope(data);
    }

    @GetMapping("/tag-matrix")
    public Map<String, Object> getTagMatrix() {
        List<HgiScore> scores = hgiScoreRepository.findAll();
        int chronicCount = Math.max((int) scores.stream().filter(s -> s.getLayerCode() != null && !"L0".equals(s.getLayerCode())).count(), 2);
        List<Map<String, Object>> data = List.of(
                tagRow("高风险R3", "SH_HGI_CHRONIC", "HGI慢病管理版", 0.16, chronicCount + 8, 1.4),
                tagRow("HTN慢病", "SH_HGI_CHRONIC", "HGI慢病管理版", 0.13, chronicCount + 12, 1.1),
                tagRow("DM慢病", "SH_HGI_CHRONIC", "HGI慢病管理版", 0.12, chronicCount + 10, 0.8),
                tagRow("老年65+", "SH_HGI_LTC", "HGI长护支持版", 0.09, chronicCount + 6, 0.5),
                tagRow("健康成人", "SH_HIGH_END", "上海高端医疗试点版", 0.11, Math.max(scores.size(), 4), 1.7),
                tagRow("少儿家庭", "SH_HGI_CHILD", "沪儿保试点版", 0.14, 6, 2.2)
        );
        return envelope(data);
    }

    @GetMapping("/revenue-trend")
    public Map<String, Object> getRevenueTrend(@RequestParam(required = false, defaultValue = "6") Integer months) {
        int count = Math.max(1, Math.min(months == null ? 6 : months, 12));
        int policyCount = Math.max(memberPolicyRepository.findAll().size(), 1);
        List<Map<String, Object>> data = new ArrayList<>();
        for (int i = count - 1; i >= 0; i--) {
            String month = LocalDateTime.now().minusMonths(i).format(DateTimeFormatter.ofPattern("yyyy-MM"));
            double premium = round2((policyCount * 1.2) + ((count - i) * 2.6));
            double service = round2((policyCount * 0.18) + ((count - i) * 0.35));
            data.add(Map.of(
                    "month", month,
                    "premiumRevenue", premium,
                    "serviceRevenue", service
            ));
        }
        return envelope(data);
    }

    @GetMapping("/funnel-residents")
    public Map<String, Object> getFunnelResidents(@RequestParam(required = false) String stage) {
        Map<String, HgiScore> scoreMap = hgiScoreRepository.findAll().stream()
                .sorted(Comparator.comparing(HgiScore::getTotalScore, Comparator.nullsLast(Comparator.naturalOrder())))
                .collect(Collectors.toMap(HgiScore::getPersonaKey, s -> s, (a, b) -> a, LinkedHashMap::new));
        List<Map<String, Object>> data = healthProfileRepository.findAll().stream()
                .limit(6)
                .map(profile -> {
                    HgiScore score = scoreMap.get(profile.getPersonaKey());
                    List<String> tags = new ArrayList<>();
                    if (Boolean.TRUE.equals(profile.getIsChronicDisease())) tags.add("慢病");
                    if (profile.getLtcLevel() != null && !profile.getLtcLevel().isBlank()) tags.add(profile.getLtcLevel());
                    if (score != null && score.getRiskLevel() != null) tags.add(score.getRiskLevel().toUpperCase(Locale.ROOT));
                    return Map.<String, Object>of(
                            "id", profile.getId(),
                            "name", profile.getName(),
                            "tags", tags,
                            "hgiScore", score != null && score.getTotalScore() != null ? score.getTotalScore() : 0,
                            "insuranceStatus", score != null && score.getTotalScore() != null && score.getTotalScore() >= 70 ? "已投保" : "待投保",
                            "lastAction", stage != null && !stage.isBlank() ? "查看" + stage + "阶段详情" : "浏览产品详情",
                            "lastActionTime", LocalDateTime.now().minusHours(profile.getId() == null ? 1 : profile.getId()).format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"))
                    );
                })
                .collect(Collectors.toList());
        return envelope(data);
    }

    private Map<String, Object> sourceRow(String source, int exposure, int conversion) {
        return Map.of(
                "source", source,
                "exposureUV", exposure,
                "conversionUV", conversion,
                "conversionRate", round4(ratio(conversion, exposure) / 100.0)
        );
    }

    private Map<String, Object> tagRow(String tag, String productCode, String productName, double rate, int sample, double change) {
        return Map.of(
                "tag", tag,
                "productCode", productCode,
                "productName", productName,
                "conversionRate", round4(rate),
                "sampleSize", sample,
                "change", round2(change)
        );
    }

    private double ratio(int numerator, int denominator) {
        if (denominator <= 0) return 0.0;
        return (numerator * 100.0) / denominator;
    }

    private double round2(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private double round4(double value) {
        return Math.round(value * 10000.0) / 10000.0;
    }

    private Map<String, Object> envelope(Object data) {
        return Map.of(
                "code", 200,
                "msg", "success",
                "data", data,
                "meta", Map.of(
                        "dataSource", "simulated_aggregation",
                        "trustLevel", "LOW",
                        "note", "基于种子数据的模拟聚合，非真实业务数据"
                )
        );
    }
}
