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
@RequestMapping("/crossend")
@RequiredArgsConstructor
public class PatientCrossEndController {

    private final CrossEndService crossEndService;

    private String patientKey(Authentication auth) {
        if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
            Object userKey = details.get("userKey");
            Object userType = details.get("userType");
            if (userKey instanceof String key && !key.isBlank()
                    && (userType == null || "patient".equals(userType) || "insured".equals(userType))) {
                return key;
            }
        }
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Unable to resolve patient key from auth context");
    }

    // GET /crossend/referrals
    @GetMapping("/referrals")
    public ApiResponse<List<Referral>> getPatientReferrals(Authentication auth) {
        return ApiResponse.ok(crossEndService.getPatientReferrals(patientKey(auth)));
    }

    // PATCH /crossend/referrals/{id}/acknowledge-next-step
    @PatchMapping("/referrals/{id}/acknowledge-next-step")
    public ApiResponse<Referral> acknowledgeNextStep(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok(crossEndService.acknowledgeReferral(id, patientKey(auth)));
    }

    // POST /crossend/referrals/{id}/acknowledge
    @PostMapping("/referrals/{id}/acknowledge")
    public ApiResponse<Referral> acknowledgeReferral(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok(crossEndService.acknowledgeReferral(id, patientKey(auth)));
    }

    // GET /crossend/service-completions
    @GetMapping("/service-completions")
    public ApiResponse<List<ServiceCompletion>> getPendingServiceCompletions(Authentication auth) {
        return ApiResponse.ok(crossEndService.getPendingServiceCompletions(patientKey(auth)));
    }

    // PATCH /crossend/service-completions/{id}/confirm
    @PatchMapping("/service-completions/{id}/confirm")
    public ApiResponse<ServiceCompletion> confirmServiceCompletion(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok(crossEndService.confirmServiceCompletion(id, patientKey(auth)));
    }

    // POST /crossend/followup-answer — patient submits questionnaire answers
    @PostMapping("/followup-answer")
    public ApiResponse<Map<String, Object>> submitFollowupAnswer(
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        Long profileTaskId = ((Number) body.get("profileTaskId")).longValue();
        String answersJson = (String) body.getOrDefault("answersJson", "{}");
        return ApiResponse.ok(crossEndService.submitFollowupAnswer(profileTaskId, patientKey(auth), answersJson));
    }
}
