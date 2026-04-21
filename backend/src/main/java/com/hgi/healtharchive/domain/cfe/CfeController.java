package com.hgi.healtharchive.domain.cfe;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineCfeSnapshot;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequiredArgsConstructor
public class CfeController {

    private final RuleEngineRequestContextFactory contextFactory;
    private final CfeAdminFacade facade;

    /** Trigger full DISEASE_IDENTITY evaluation for a persona. */
    @PostMapping("/admin/cfe/{personaKey}/evaluate")
    public ApiResponse<Map<String, Object>> evaluate(@PathVariable String personaKey, HttpServletRequest request) {
        return ApiResponse.ok(facade.evaluateIdentity(personaKey, contextFactory.create(request)));
    }

    /** Trigger CLINICAL_STATE evaluation for a persona. */
    @PostMapping("/admin/cfe/{personaKey}/evaluate-clinical")
    public ApiResponse<Map<String, Object>> evaluateClinical(@PathVariable String personaKey, HttpServletRequest request) {
        return ApiResponse.ok(facade.evaluateClinical(personaKey, contextFactory.create(request)));
    }

    /** Read cached present diseases (no re-evaluation). */
    @GetMapping("/admin/cfe/{personaKey}/identity")
    public ApiResponse<Map<String, Object>> identity(@PathVariable String personaKey, HttpServletRequest request) {
        return ApiResponse.ok(facade.identity(personaKey, contextFactory.create(request)));
    }

    /** List all feature definitions, optionally filtered by semantic_role. */
    @GetMapping("/admin/cfe/defs")
    public ApiResponse<List<CfeFeatureDef>> defs(
            @RequestParam(name = "semantic_role", required = false) String semanticRole) {
        return ApiResponse.ok(facade.getDefinitions(semanticRole));
    }

    /** Shared semantic snapshot — grouped by 5 layers. */
    @GetMapping("/cfe/{personaKey}/snapshot")
    public ApiResponse<RuleEngineCfeSnapshot> snapshot(@PathVariable String personaKey) {
        return ApiResponse.ok(facade.getSnapshot(personaKey));
    }

    /** Feature change history for a persona (optionally filtered by feature_code). */
    @GetMapping("/admin/cfe/{personaKey}/history")
    public ApiResponse<List<CfeFeatureResultHistory>> history(
            @PathVariable String personaKey,
            @RequestParam(name = "feature_code", required = false) String featureCode) {
        return ApiResponse.ok(facade.getHistory(personaKey, featureCode));
    }
}
