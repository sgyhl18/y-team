package com.hgi.healtharchive.domain.ruleexec;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/admin/rule-execution")
@RequiredArgsConstructor
public class RuleReplayAdminController {

    private final RuleReplayService replayService;

    @PostMapping("/personas/{personaKey}/replay")
    public ApiResponse<Map<String, Object>> replayPersona(
            @PathVariable String personaKey,
            @RequestBody ReplayActionRequest request,
            Authentication auth) {
        return ApiResponse.ok(replayService.replayByPersona(
                personaKey, operator(auth), request.reason(), request.idempotencyKey(), request.replayDataMode()));
    }

    @PostMapping("/traces/{traceId}/replay")
    public ApiResponse<Map<String, Object>> replayTrace(
            @PathVariable Long traceId,
            @RequestBody ReplayActionRequest request,
            Authentication auth) {
        return ApiResponse.ok(replayService.replayByTraceId(
                traceId, operator(auth), request.reason(), request.idempotencyKey(), request.replayDataMode()));
    }

    @GetMapping("/traces/{traceId}/replays")
    public ApiResponse<Map<String, Object>> getReplays(@PathVariable Long traceId) {
        return ApiResponse.ok(replayService.getReplayChain(traceId));
    }

    private String operator(Authentication auth) {
        return auth != null && auth.getName() != null ? auth.getName() : "system";
    }

    public record ReplayActionRequest(String reason, String idempotencyKey, String replayDataMode) {}
}
