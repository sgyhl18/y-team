package com.hgi.healtharchive.domain.orchestration.stratification;

import com.hgi.engine.api.dto.FeatureStateDto;
import com.hgi.engine.api.dto.StratificationResultDto;
import com.hgi.engine.api.dto.TagMatchDto;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult.TagMatch;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 人群分层适配器（P0-4：Bridge 只做适配）。
 *
 * 算法实现已迁移到 hgi-rule-engine-core.jar（HGI 知识产权保护）。
 * 本类仅负责：
 *   1. CfeFeatureResult → FeatureStateDto 类型转换
 *   2. 调用 JAR 引擎
 *   3. StratificationResultDto → RuleEngineStratificationResult 类型转换
 *
 * 禁止在此类中写任何阈值、分层规则、业务判断逻辑。
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class StratificationEngine {

    private final com.hgi.engine.stratification.StratificationEngine jarEngine;

    public RuleEngineStratificationResult stratify(String personaKey, List<CfeFeatureResult> features) {
        List<FeatureStateDto> dtos = features.stream()
                .map(f -> new FeatureStateDto(f.getFeatureCode(), f.getTruthState()))
                .toList();

        StratificationResultDto result = jarEngine.stratify(personaKey, dtos);

        log.debug("[STRAT-ADAPTER] {} → {} (engine v{})", personaKey, result.mainLayer(), result.engineVersion());

        return toRuleEngineResult(result);
    }

    private RuleEngineStratificationResult toRuleEngineResult(StratificationResultDto dto) {
        return new RuleEngineStratificationResult(
                dto.personaKey(),
                dto.mainLayer(),
                mapTags(dto.mainLayerDetail()),
                mapTags(dto.audienceTags()),
                mapTags(dto.diseaseProgramTags()),
                mapTags(dto.episodeFlags()),
                mapTags(dto.specialAccessFlags()),
                dto.confidence(),
                dto.supportingFlags()
        );
    }

    private List<TagMatch> mapTags(List<TagMatchDto> dtos) {
        if (dtos == null) return List.of();
        return dtos.stream()
                .map(d -> new TagMatch(d.value(), d.label(), d.layerCode()))
                .toList();
    }
}
