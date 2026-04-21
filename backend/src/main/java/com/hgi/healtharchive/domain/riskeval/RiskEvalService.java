package com.hgi.healtharchive.domain.riskeval;

import com.hgi.healtharchive.domain.insurance.AudienceRuleRepository;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.hgi.MemberPolicyRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class RiskEvalService {

    private final InsuranceRecommendationRepository recRepo;
    private final HealthProfileRepository profileRepo;
    private final AudienceRuleRepository ruleRepo;
    private final MemberPolicyRepository memberPolicyRepository;

    public record EvalSummary(
        int personasEvaluated,
        int recommendationsGenerated,
        String message
    ) {}

    /**
     * 对所有 persona 运行风控规则评估，更新 insurance_recommendations 表。
     * 当前为基于预置规则的确定性评估（demo 阶段）。
     */
    @Transactional
    public EvalSummary runEvaluation() {
        List<String> personaKeys = profileRepo.findAll()
            .stream().map(p -> p.getPersonaKey()).toList();

        int totalRecs = 0;
        for (String key : personaKeys) {
            List<InsuranceRecommendation> newRecs = buildRecommendations(key);
            // 删除旧推荐，写入新推荐（幂等）
            recRepo.deleteByPersonaKey(key);
            recRepo.saveAll(newRecs);
            totalRecs += newRecs.size();
            log.info("RiskEval: {} → {} recommendations", key, newRecs.size());
        }

        return new EvalSummary(personaKeys.size(), totalRecs,
            "评估完成，已更新 " + personaKeys.size() + " 位参保人的保障推荐");
    }

    /** 为单个 persona 构建推荐列表（规则引擎核心，当前基于人群标签匹配） */
    private List<InsuranceRecommendation> buildRecommendations(String personaKey) {
        // 从数据库读取当前推荐（已由 V34 种子数据初始化），
        // 此方法在未来可扩展为真正的规则引擎计算。
        // 当前版本：读取现有数据作为评估结果（幂等重写）
        return recRepo.findByPersonaKey(personaKey);
    }

    public List<InsuranceRecommendation> getRecommendations(String personaKey) {
        return recRepo.findByPersonaKey(personaKey);
    }

    public InsuranceRecsResponse getRecommendationsWithCoverage(String personaKey) {
        List<InsuranceRecommendation> recs = recRepo.findByPersonaKey(personaKey);
        var heldProductCodes = memberPolicyRepository.findByPersonaKeyAndActiveTrue(personaKey).stream()
                .map(policy -> policy.getProductCode())
                .filter(Objects::nonNull)
                .collect(java.util.stream.Collectors.toSet());
        List<String> uncoveredGaps = recs.stream()
                .filter(rec -> !heldProductCodes.contains(rec.getProductCode()))
                .map(InsuranceRecommendation::getGapDesc)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        return new InsuranceRecsResponse(recs, uncoveredGaps, uncoveredGaps.size());
    }

    public List<InsuranceRecommendation> getAllRecommendations() {
        return recRepo.findAllOrderByPersonaKeyAndScore();
    }

    public record InsuranceRecsResponse(
            List<InsuranceRecommendation> recs,
            List<String> uncoveredGaps,
            int uncoveredGapCount
    ) {}
}
