package com.hgi.healtharchive.domain.pipeline;

import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionFacade;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionRequest;
import com.hgi.healtharchive.domain.ruleexec.RuleReplayDataMode;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Debug/test-only controller: runs the full BF pipeline in sequence.
 * CFE evaluate → Stratify → CareGap evaluate → Pathway assign → Task generate
 *
 * NOT a production entry point — used by harness scripts for one-click full-pipeline runs.
 */
@RestController
@RequestMapping("/admin/pipeline")
@RequiredArgsConstructor
public class PipelineController {

    private final RuleExecutionFacade ruleExecutionFacade;
    private final RuleEngineRequestContextFactory contextFactory;

    @PostMapping("/{personaKey}/run-full")
    public ResponseEntity<Map<String, Object>> runFull(@PathVariable String personaKey, HttpServletRequest request) {
        var context = contextFactory.create(request);
        RuleExecutionRequest execRequest = new RuleExecutionRequest(
                personaKey,
                null,
                context.operator(),
                "MANUAL_PIPELINE",
                RuleReplayDataMode.CURRENT_DATA.name(),
                null,
                null,
                false,
                context.requestId(),
                context.traceId(),
                context.timeoutMs()
        );
        Map<String, Object> result = ruleExecutionFacade.runFull(execRequest);
        return ResponseEntity.ok(result);
    }
}
