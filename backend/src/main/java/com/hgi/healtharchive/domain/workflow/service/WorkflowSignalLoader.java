package com.hgi.healtharchive.domain.workflow.service;

import com.hgi.engine.api.workflow.CandidateSignalDto;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.orchestration.cfe.CfeEvaluationEngine;
import com.hgi.healtharchive.domain.port.CfePort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

/**
 * S4 Phase 4 · 为 admin orchestrate/dry-run 加载 CandidateSignalDto。
 *
 * 芹芹 S4 第 5 条拍板 + 我的补充决策:
 *   · signals 不接受前端自由 JSON,后端内部按 personaKey 自动捞(防伪造信号绕过 CFE 决策)
 *   · 默认读 {@code cfe_feature_result} 表(缓存),admin 可传 realtime=true 强制
 *     跑 {@link CfeEvaluationEngine#evaluate} 重算
 *
 * 只将 {@code truth_state = 'TRUE'} 的 feature 转成 signal(present=true),
 * FALSE / UNKNOWN 不生成 signal(arbitrator 按信号存在判定,不存在 = 不触发)。
 */
@Service
@RequiredArgsConstructor
public class WorkflowSignalLoader {

    private final CfePort cfePort;
    private final CfeEvaluationEngine cfeEvaluationEngine;

    public List<CandidateSignalDto> loadSignals(String personaKey, boolean realtime, String executionId) {
        List<CfeFeatureResult> results;
        if (realtime) {
            results = cfeEvaluationEngine.evaluate(personaKey, executionId);
        } else {
            results = cfePort.findResultsByPersonaAndTruthState(personaKey, "TRUE");
        }
        return results.stream()
                .filter(r -> "TRUE".equals(r.getTruthState()))  // realtime 路径也可能返回 FALSE/UNKNOWN
                .map(r -> toCandidateSignal(r, personaKey))
                .toList();
    }

    private CandidateSignalDto toCandidateSignal(CfeFeatureResult r, String personaKey) {
        Instant observedAt = r.getEvaluatedAt() != null
                ? r.getEvaluatedAt().atZone(ZoneOffset.UTC).toInstant()
                : Instant.now();
        return new CandidateSignalDto("FEATURE", r.getFeatureCode(), personaKey, true, observedAt);
    }
}
