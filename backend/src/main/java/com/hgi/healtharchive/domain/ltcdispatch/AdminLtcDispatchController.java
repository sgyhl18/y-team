package com.hgi.healtharchive.domain.ltcdispatch;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.homevisit.HomeVisitRecord;
import com.hgi.healtharchive.domain.homevisit.HomeVisitRepository;
import com.hgi.healtharchive.domain.homevisit.ServiceCheckinReview;
import com.hgi.healtharchive.domain.homevisit.ServiceCheckinReviewRepository;
import com.hgi.healtharchive.domain.homevisit.ServiceCheckinToken;
import com.hgi.healtharchive.domain.homevisit.ServiceCheckinTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/admin/ltc")
@RequiredArgsConstructor
public class AdminLtcDispatchController {

    private final LtcDispatchService ltcDispatchService;
    private final ServiceCheckinTokenRepository serviceCheckinTokenRepository;
    private final ServiceCheckinReviewRepository serviceCheckinReviewRepository;
    private final HomeVisitRepository homeVisitRepository;

    @GetMapping("/caregivers")
    public ApiResponse<List<Map<String, Object>>> caregivers() {
        return ApiResponse.ok(ltcDispatchService.getAll());
    }

    @GetMapping("/caregivers/paused")
    public ApiResponse<List<Map<String, Object>>> pausedCaregivers() {
        return ApiResponse.ok(ltcDispatchService.getPausedCaregivers());
    }

    @PostMapping("/dispatch/generate")
    public ApiResponse<Map<String, Object>> generateVisit(@RequestBody Map<String, String> body) {
        return ApiResponse.ok(ltcDispatchService.generateVisit(body.get("personaKey")));
    }

    @PostMapping("/visits/{visitId}/assign")
    public ApiResponse<Map<String, Object>> assignVisit(
            @PathVariable Long visitId,
            @RequestBody Map<String, String> body) {
        return ApiResponse.ok(ltcDispatchService.assignVisit(visitId, body.get("caregiverKey")));
    }

    @PostMapping("/visits/{visitId}/checkin-token")
    @Transactional
    public ApiResponse<Map<String, Object>> generateCheckinToken(@PathVariable Long visitId) {
        HomeVisitRecord visit = homeVisitRepository.findById(visitId)
                .orElseThrow(() -> new IllegalArgumentException("Visit not found: " + visitId));
        if (!Set.of("scheduled", "ready_to_service", "assigned").contains(visit.getStatus() == null ? "" : visit.getStatus().toLowerCase())) {
            throw new IllegalArgumentException("服务单状态不允许生成签到码");
        }
        LocalDateTime now = LocalDateTime.now();
        serviceCheckinTokenRepository.invalidateExistingTokens(visitId, now);
        ServiceCheckinToken token = new ServiceCheckinToken();
        token.setId(UUID.randomUUID().toString());
        token.setVisitId(visitId);
        token.setToken(UUID.randomUUID().toString().replace("-", ""));
        token.setCreatedAt(now);
        token.setExpiresAt(now.plusHours(1));
        serviceCheckinTokenRepository.save(token);
        return ApiResponse.ok(Map.of(
                "token", token.getToken(),
                "expiresAt", token.getExpiresAt().toString(),
                "visitId", visitId
        ));
    }

    @PatchMapping("/checkin-reviews/{reviewId}")
    @Transactional
    public ApiResponse<Map<String, Object>> reviewCheckin(
            @PathVariable String reviewId,
            @RequestBody Map<String, String> body) {
        ServiceCheckinReview review = serviceCheckinReviewRepository.findById(reviewId)
                .orElseThrow(() -> new IllegalArgumentException("Review not found: " + reviewId));
        String status = body.getOrDefault("status", "REJECTED").trim().toUpperCase();
        review.setStatus(status);
        review.setReviewNote(body.get("reviewNote"));
        review.setReviewedAt(LocalDateTime.now());
        review.setReviewerId("admin:default");
        serviceCheckinReviewRepository.save(review);
        if ("APPROVED".equals(status)) {
            HomeVisitRecord visit = homeVisitRepository.findById(review.getVisitId())
                    .orElseThrow(() -> new IllegalArgumentException("Visit not found: " + review.getVisitId()));
            visit.setStatus("checked_in");
            visit.setCheckedInAt(LocalDateTime.now());
            visit.setCheckinMethod("PHOTO_REVIEW");
            visit.setCheckinReviewId(review.getId());
            homeVisitRepository.save(visit);
        }
        return ApiResponse.ok(Map.of(
                "reviewId", review.getId(),
                "status", review.getStatus(),
                "visitId", review.getVisitId()
        ));
    }
}
