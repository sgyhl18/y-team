package com.hgi.healtharchive.domain.auth;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequiredArgsConstructor
public class StatsController {

    private final UserRepository userRepository;

    @GetMapping("/stats/enrollment-count")
    public ApiResponse<Map<String, Long>> getEnrollmentCount() {
        long count = userRepository.countByActivationCompletedAtIsNotNull();
        return ApiResponse.ok(Map.of("activeCount", count));
    }
}
