package com.hgi.healtharchive.domain.ruleexec.batch;

import com.hgi.healtharchive.domain.ruleexec.RuleReplayService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class RuleReplayBatchWorker {

    private final RuleReplayBatchService batchService;
    private final RuleReplayService replayService;

    @Scheduled(fixedDelay = 3000)
    public void processReplayBatchQueue() {
        RuleReplayBatch batch = batchService.findRunningBatch()
                .or(() -> batchService.findPendingBatch().map(next -> batchService.markBatchRunning(next.getId())))
                .orElse(null);
        if (batch == null || "CANCELLED".equals(batch.getStatus())) {
            return;
        }
        RuleReplayBatchItem item = batchService.findNextPendingItem(batch.getId()).orElse(null);
        if (item == null) {
            batchService.refreshBatchSummary(batch.getId());
            return;
        }
        batchService.markItemRunning(item.getId());
        try {
            Map<String, Object> result = item.getSourceTraceId() != null
                    ? replayService.replayByTraceId(
                    item.getSourceTraceId(),
                    batch.getCreatedBy(),
                    batch.getReason(),
                    item.getIdempotencyKey(),
                    item.getReplayDataMode())
                    : replayService.replayByPersona(
                    item.getTargetKey(),
                    batch.getCreatedBy(),
                    batch.getReason(),
                    item.getIdempotencyKey(),
                    item.getReplayDataMode());
            String status = String.valueOf(result.get("status"));
            Long traceId = asLong(result.get("traceId"));
            String ruleVersion = asString(result.get("ruleVersion"));
            if ("SUCCESS".equals(status)) {
                batchService.markItemSuccess(item.getId(), traceId, ruleVersion);
            } else if ("SKIPPED".equals(status)) {
                batchService.markItemSkipped(item.getId(), traceId, ruleVersion, "RULE_EXECUTION_SKIPPED", "Replay skipped");
            } else {
                batchService.markItemFailed(item.getId(), asString(result.get("errorCode")), asString(result.get("errorMessage")), traceId, ruleVersion);
            }
        } catch (Exception ex) {
            log.error("MONITOR: replay batch item {} failed", item.getId(), ex);
            batchService.markItemFailed(item.getId(), "REPLAY_BATCH_ITEM_FAILED", ex.getMessage(), null, item.getRuleVersionEffective());
        }
    }

    private Long asLong(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value == null) {
            return null;
        }
        return Long.parseLong(String.valueOf(value));
    }

    private String asString(Object value) {
        return value == null ? null : String.valueOf(value);
    }
}
