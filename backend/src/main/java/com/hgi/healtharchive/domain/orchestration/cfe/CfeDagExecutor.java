package com.hgi.healtharchive.domain.orchestration.cfe;

import com.hgi.engine.api.dto.CfeFeatureDefDto;
import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * CFE DAG 执行器适配器（P0-4：Bridge 只做适配）。
 * 算法（Kahn 拓扑排序）已迁移到 hgi-rule-engine-core.jar 的
 * {@link com.hgi.engine.cfe.CfeDagExecutor}。
 * 本类负责类型转换 + 调用 JAR（JAR Bean 由 RuleEngineConfig 注册）。
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class CfeDagExecutor {

    private final com.hgi.engine.cfe.CfeDagExecutor jarDagExecutor;

    public List<List<CfeFeatureDef>> buildExecutionBatches(List<CfeFeatureDef> allDefs) {
        Map<String, CfeFeatureDef> byCode = allDefs.stream()
                .collect(Collectors.toMap(CfeFeatureDef::getFeatureCode, d -> d));

        List<CfeFeatureDefDto> dtos = allDefs.stream()
                .map(d -> new CfeFeatureDefDto(
                        d.getId(), d.getFeatureCode(), d.getFeatureName(),
                        d.getFeatureTier(), d.getSemanticRole(), d.getValueType(),
                        d.getEvaluationJson(), d.getDependsOnFeatureCodesJson(),
                        d.getExclusionFeatureCodesJson(), d.getReviewTriggerPolicy(),
                        d.getReviewDays(), d.getEnabled()))
                .toList();

        List<List<CfeFeatureDefDto>> dtoBatches = jarDagExecutor.buildExecutionBatches(dtos);

        return dtoBatches.stream()
                .map(batch -> batch.stream()
                        .map(dto -> byCode.get(dto.featureCode()))
                        .filter(d -> d != null)
                        .collect(Collectors.toList()))
                .filter(b -> !b.isEmpty())
                .collect(Collectors.toList());
    }
}
