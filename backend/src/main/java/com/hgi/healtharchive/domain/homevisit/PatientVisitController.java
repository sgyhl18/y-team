package com.hgi.healtharchive.domain.homevisit;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/homevisits")
@RequiredArgsConstructor
public class PatientVisitController {

    private final CaregiverService caregiverService;

    @GetMapping("/{key}")
    public ApiResponse<List<Map<String, Object>>> getMyVisits(@PathVariable String key) {
        return ApiResponse.ok(caregiverService.getPatientVisits(key));
    }

    @PostMapping("/{id}/confirm")
    public ApiResponse<Map<String, Object>> confirmVisit(@PathVariable Long id) {
        return ApiResponse.ok(caregiverService.patientConfirm(id));
    }
}
