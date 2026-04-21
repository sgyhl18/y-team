package com.hgi.healtharchive.domain.orchestration;

import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.orchestration.caregap.CareGapEvaluationEngine;
import com.hgi.healtharchive.domain.orchestration.cfe.CfeEvaluationEngine;
import com.hgi.healtharchive.domain.orchestration.pathway.PathwayAssignmentEngine;
import com.hgi.healtharchive.domain.orchestration.stratification.StratificationEngine;
import com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult;
import com.hgi.healtharchive.domain.pathway.TaskGenerationResult;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class ResidentEngineOrchestrationService {

    private final CfeEvaluationEngine cfeEngine;
    private final StratificationEngine stratEngine;
    private final CareGapEvaluationEngine gapEngine;
    private final PathwayAssignmentEngine pathwayEngine;
    private final EntityManager entityManager;
    private final HgiScoreRepository hgiScoreRepository;

    @Transactional
    public OrchestrationResult orchestrate(OrchestrationTrigger trigger) {
        String personId = trigger.personId();
        String runId = UUID.randomUUID().toString();
        log.info("[ORCH] Starting orchestration for {} (run={}, source={}, mode={})",
                personId, runId, trigger.source(), trigger.syncMode());
        long start = System.currentTimeMillis();

        OrchestrationContext ctx = new OrchestrationContext(personId, runId);

        try {
            // Phase 1: CFE evaluation
            List<CfeFeatureResult> features = cfeEngine.evaluate(personId, runId);
            ctx.setFeatures(features);
            ctx.setCfeStatus("SUCCESS");
        } catch (Exception e) {
            log.error("[ORCH] CFE failed for {}: {}", personId, e.getMessage(), e);
            ctx.setCfeStatus("FAILED");
            ctx.setErrorMessage("CFE: " + e.getMessage());
            return finishAndLog(ctx, start);
        }

        try {
            // Phase 2: Stratification
            RuleEngineStratificationResult layerResult = stratEngine.stratify(personId, ctx.features());
            ctx.setLayerResult(layerResult);
            ctx.setStratStatus("SUCCESS");
            // BUG-18 修复（2026-04-17 波 2 第二轮）：orchestration 新算出的主层级要写回
            // hgi_scores.layer_code，否则 score-explain API 仍返旧缓存值（如 L4 而非实时 L3）
            persistLayerToHgiScore(personId, layerResult.mainLayer());
        } catch (Exception e) {
            log.error("[ORCH] Stratification failed for {}: {}", personId, e.getMessage(), e);
            ctx.setStratStatus("FAILED");
            ctx.setErrorMessage("STRAT: " + e.getMessage());
            return finishAndLog(ctx, start);
        }

        try {
            // Phase 3: CareGap evaluation
            Map<String, Object> gapResult = gapEngine.evaluate(personId, ctx);
            ctx.setGapResult(gapResult);
            ctx.setGapStatus("SUCCESS");
        } catch (Exception e) {
            log.warn("[ORCH] CareGap soft-failed for {}: {}", personId, e.getMessage());
            ctx.setGapStatus("PARTIAL");
        }

        try {
            // Phase 4: Pathway assignment
            PathwayAssignmentResult pathResult = pathwayEngine.assignPathways(personId, ctx);
            ctx.setPathwayResult(Map.of(
                    "enrollments", pathResult.enrollments(),
                    "newlyEnrolled", pathResult.newlyEnrolled(),
                    "exited", pathResult.exited()
            ));
            ctx.setPathwayStatus("SUCCESS");
        } catch (Exception e) {
            log.warn("[ORCH] Pathway soft-failed for {}: {}", personId, e.getMessage());
            ctx.setPathwayStatus("PARTIAL");
        }

        try {
            // Phase 5: Task generation
            TaskGenerationResult taskResult = pathwayEngine.generateTasks(personId, ctx);
            ctx.setTaskResult(Map.of(
                    "tasks", taskResult.tasks(),
                    "generated", taskResult.generated()
            ));
            ctx.setTaskStatus("SUCCESS");
        } catch (Exception e) {
            log.warn("[ORCH] Task generation soft-failed for {}: {}", personId, e.getMessage());
            ctx.setTaskStatus("PARTIAL");
        }

        return finishAndLog(ctx, start);
    }

    /**
     * 把 orchestration Phase 2 算出的 layer_code 写回最新一条 hgi_scores 记录。
     * 失败不影响主流程（仅警告日志），避免因 UPDATE 失败阻塞 GAP/PATHWAY/TASK。
     */
    private void persistLayerToHgiScore(String personaKey, String newLayer) {
        if (newLayer == null || newLayer.isBlank()) return;
        try {
            HgiScore latest = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey).orElse(null);
            if (latest == null) {
                // BUG-18 补丁（2026-04-17 波 3 批 1 发现）：bf01_* 等 persona 没有
                // hgi_scores 初始记录（V2 seed 只给 li_* 加了），之前 skip 会让 populationLayer
                // 永远 null。改为 INSERT 最小记录（只带 layer_code + calculated_at，其他字段
                // NULL 等 HgiCalculator 补全）。
                HgiScore seed = new HgiScore();
                seed.setPersonaKey(personaKey);
                seed.setLayerCode(newLayer);
                seed.setCalculatedAt(LocalDateTime.now());
                hgiScoreRepository.save(seed);
                log.debug("[ORCH] Seeded new hgi_scores row for {} with layer_code={}", personaKey, newLayer);
                return;
            }
            if (newLayer.equals(latest.getLayerCode())) return;  // 无变化不写
            latest.setLayerCode(newLayer);
            hgiScoreRepository.save(latest);
            log.debug("[ORCH] Persisted layer_code={} to hgi_scores for {}", newLayer, personaKey);
        } catch (Exception e) {
            log.warn("[ORCH] Failed to persist layer_code for {}: {}", personaKey, e.getMessage());
        }
    }

    private OrchestrationResult finishAndLog(OrchestrationContext ctx, long start) {
        long elapsed = System.currentTimeMillis() - start;
        log.info("[ORCH] Completed for {} in {}ms: CFE={} STRAT={} GAP={} PATH={} TASK={}",
                ctx.personId(), elapsed, ctx.cfeStatus(), ctx.stratStatus(),
                ctx.gapStatus(), ctx.pathwayStatus(), ctx.taskStatus());

        try {
            entityManager.createNativeQuery(
                    "INSERT INTO engine_orchestration_log (person_id, run_id, trigger_source, sync_mode, " +
                    "cfe_status, strat_status, gap_status, pathway_status, task_status, duration_ms, error_message) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
                    .setParameter(1, ctx.personId())
                    .setParameter(2, ctx.runId())
                    .setParameter(3, "PIPELINE")
                    .setParameter(4, "BATCH")
                    .setParameter(5, ctx.cfeStatus())
                    .setParameter(6, ctx.stratStatus())
                    .setParameter(7, ctx.gapStatus())
                    .setParameter(8, ctx.pathwayStatus())
                    .setParameter(9, ctx.taskStatus())
                    .setParameter(10, (int) elapsed)
                    .setParameter(11, ctx.errorMessage())
                    .executeUpdate();
        } catch (Exception e) {
            log.warn("[ORCH] Failed to write orchestration log: {}", e.getMessage());
        }

        return OrchestrationResult.from(ctx);
    }
}
