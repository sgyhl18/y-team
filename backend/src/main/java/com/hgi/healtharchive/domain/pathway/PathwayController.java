package com.hgi.healtharchive.domain.pathway;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequiredArgsConstructor
public class PathwayController {

    private final RuleEngineRequestContextFactory contextFactory;
    private final PathwayAdminFacade facade;

    /**
     * POST /admin/pathway/{personaKey}/assign — trigger full pathway assignment.
     */
    @PostMapping("/admin/pathway/{personaKey}/assign")
    public ResponseEntity<Map<String, Object>> assignPathways(@PathVariable String personaKey, HttpServletRequest request) {
        PathwayAssignmentResult result = facade.assignPathways(personaKey, contextFactory.create(request));
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("data", result);
        return ResponseEntity.ok(response);
    }

    /**
     * GET /admin/pathway/{personaKey}/enrollments — list ACTIVE enrollments.
     */
    @GetMapping("/admin/pathway/{personaKey}/enrollments")
    public ResponseEntity<Map<String, Object>> getEnrollments(@PathVariable String personaKey) {
        List<PathwayEnrollment> active = facade.getActiveEnrollments(personaKey);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("data", active);
        return ResponseEntity.ok(response);
    }

    /**
     * GET /admin/pathway/defs — list all pathway definitions.
     */
    @GetMapping("/admin/pathway/defs")
    public ResponseEntity<Map<String, Object>> getDefs() {
        List<PathwayDef> defs = facade.getDefinitions();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("data", defs);
        return ResponseEntity.ok(response);
    }

    /**
     * GET /admin/pathway/defs/{pathwayCode}/stages — list stages for a pathway.
     */
    @GetMapping("/admin/pathway/defs/{pathwayCode}/stages")
    public ResponseEntity<Map<String, Object>> getStages(@PathVariable String pathwayCode) {
        List<PathwayStageDef> stages = facade.getStages(pathwayCode);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("data", stages);
        return ResponseEntity.ok(response);
    }

    /**
     * POST /admin/pathway/{personaKey}/evaluate-stages — trigger stage transition only (no re-enrollment).
     */
    @PostMapping("/admin/pathway/{personaKey}/evaluate-stages")
    public ResponseEntity<Map<String, Object>> evaluateStages(@PathVariable String personaKey) {
        StageTransitionResult result = facade.evaluateStages(personaKey);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("data", result);
        return ResponseEntity.ok(response);
    }

    /**
     * POST /admin/pathway/{personaKey}/generate-tasks — trigger dynamic task generation.
     */
    @PostMapping("/admin/pathway/{personaKey}/generate-tasks")
    public ResponseEntity<Map<String, Object>> generateTasks(@PathVariable String personaKey, HttpServletRequest request) {
        TaskGenerationResult result = facade.generateTasks(personaKey, contextFactory.create(request));
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("data", result);
        return ResponseEntity.ok(response);
    }

    /**
     * GET /admin/pathway/{personaKey}/history — enrollment change history.
     */
    @GetMapping("/admin/pathway/{personaKey}/history")
    public ResponseEntity<Map<String, Object>> getHistory(
            @PathVariable String personaKey,
            @RequestParam(required = false) String pathwayCode) {
        List<PathwayEnrollmentHistory> history = facade.getHistory(personaKey, pathwayCode);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("code", 200);
        response.put("data", history);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/admin/milestones/tracker")
    public ApiResponse<List<Map<String, Object>>> getMilestoneTracker(
            @RequestParam(required = false) String diseaseCode,
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(facade.getMilestoneTrackerSummary(diseaseCode, status));
    }
}
