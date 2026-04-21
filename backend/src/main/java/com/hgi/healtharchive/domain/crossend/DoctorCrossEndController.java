package com.hgi.healtharchive.domain.crossend;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/doctor/crossend")
@RequiredArgsConstructor
public class DoctorCrossEndController {

    private final CrossEndService crossEndService;

    private String doctorKey(Authentication auth) {
        if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
            Object key = details.get("userKey");
            if (key instanceof String userKey && !userKey.isBlank()) {
                return userKey;
            }
        }
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Unable to resolve doctor key from auth context");
    }

    // POST /doctor/crossend/followup/dispatch
    @PostMapping("/followup/dispatch")
    public ApiResponse<Map<String, Object>> dispatchFollowup(
            @RequestBody Map<String, Object> req,
            Authentication auth) {
        return ApiResponse.ok(crossEndService.dispatchFollowup(doctorKey(auth), req));
    }

    // POST /doctor/crossend/tasks/{id}/complete
    @PostMapping("/tasks/{id}/complete")
    public ApiResponse<Map<String, Object>> completeTask(
            @PathVariable Long id,
            @RequestBody Map<String, Object> req,
            Authentication auth) {
        return ApiResponse.ok(crossEndService.completeTask(id, doctorKey(auth), req));
    }

    // POST /doctor/crossend/tasks/{id}/dispatch-upload
    @PostMapping("/tasks/{id}/dispatch-upload")
    public ApiResponse<Map<String, Object>> dispatchMetricUpload(
            @PathVariable Long id,
            @RequestBody Map<String, Object> req,
            Authentication auth) {
        return ApiResponse.ok(crossEndService.dispatchMetricUpload(id, doctorKey(auth), req));
    }

    // POST /doctor/crossend/referrals
    @PostMapping("/referrals")
    public ApiResponse<Referral> createReferral(
            @RequestBody Map<String, Object> req,
            Authentication auth) {
        return ApiResponse.ok(crossEndService.createReferral(doctorKey(auth), req));
    }

    // GET /doctor/crossend/referrals?patientKey=...
    @GetMapping("/referrals")
    public ApiResponse<List<Referral>> getDoctorReferrals(
            @RequestParam(required = false) String patientKey,
            Authentication auth) {
        return ApiResponse.ok(crossEndService.getDoctorReferrals(doctorKey(auth), patientKey));
    }

    // PATCH /doctor/crossend/referrals/{id}
    @PatchMapping("/referrals/{id}")
    public ApiResponse<Referral> updateReferral(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return ApiResponse.ok(crossEndService.updateReferral(id, body.get("status"), body.get("note")));
    }
}
