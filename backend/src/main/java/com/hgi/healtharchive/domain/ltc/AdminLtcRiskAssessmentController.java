package com.hgi.healtharchive.domain.ltc;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/ltc/risk-assessment")
@RequiredArgsConstructor
public class AdminLtcRiskAssessmentController {

    private final LtcRiskAssessmentService ltcRiskAssessmentService;

    @GetMapping("/{personaKey}")
    public ApiResponse<LtcRiskAssessment> getCurrent(@PathVariable String personaKey) {
        return ApiResponse.ok(ltcRiskAssessmentService.getCurrent(personaKey));
    }

    @GetMapping("/{personaKey}/history")
    public ApiResponse<List<LtcRiskAssessment>> getHistory(@PathVariable String personaKey) {
        return ApiResponse.ok(ltcRiskAssessmentService.getHistory(personaKey));
    }

    @PostMapping
    public ApiResponse<LtcRiskAssessment> create(@RequestBody Map<String, Object> req) {
        return ApiResponse.ok(ltcRiskAssessmentService.create(req));
    }

    /** 人工覆盖（§5）：修改风险颜色并记录有效期和原因代码 */
    @PostMapping("/{id}/override")
    public ApiResponse<LtcRiskAssessment> applyOverride(
            @PathVariable Long id,
            @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(ltcRiskAssessmentService.applyOverride(id, req));
    }
}

