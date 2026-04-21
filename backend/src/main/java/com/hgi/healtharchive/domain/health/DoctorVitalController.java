package com.hgi.healtharchive.domain.health;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/doctor/vitals")
@RequiredArgsConstructor
public class DoctorVitalController {

    private final VitalCorrectionService vitalCorrectionService;

    @PutMapping("/{vitalId}")
    public ApiResponse<VitalCorrectionLog> correctVital(@PathVariable Long vitalId,
                                                        @RequestBody Map<String, Object> body,
                                                        Authentication auth) {
        return ApiResponse.ok(vitalCorrectionService.correctVital(
                vitalId,
                decimal(body.get("value1")),
                decimal(body.get("value2")),
                (String) body.get("reason"),
                userKey(auth),
                String.valueOf(body.getOrDefault("role", "RECORDING_DOCTOR"))));
    }

    @GetMapping("/{vitalId}/correction-history")
    public ApiResponse<List<VitalCorrectionLog>> getCorrectionHistory(@PathVariable Long vitalId) {
        return ApiResponse.ok(vitalCorrectionService.getCorrectionHistory(vitalId));
    }

    private BigDecimal decimal(Object value) {
        if (value instanceof Number n) {
            return BigDecimal.valueOf(n.doubleValue());
        }
        return null;
    }

    private String userKey(Authentication auth) {
        if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
            Object key = details.get("userKey");
            if (key instanceof String userKey && !userKey.isBlank()) {
                return userKey;
            }
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unable to resolve doctor key from auth context");
    }
}

