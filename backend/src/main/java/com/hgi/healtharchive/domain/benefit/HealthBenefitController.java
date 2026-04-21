package com.hgi.healtharchive.domain.benefit;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/health")
@RequiredArgsConstructor
public class HealthBenefitController {

    private final BenefitService benefitService;
    private final UnlockedBenefitService unlockedBenefitService;

    /**
     * GET /health/{key}/benefit-account
     * 获取参保人积分账户（含最近5条发放记录）
     */
    @GetMapping("/{key}/benefit-account")
    public ApiResponse<PointAccountDto> getBenefitAccount(@PathVariable String key) {
        return ApiResponse.ok(benefitService.getAccount(key));
    }

    /**
     * GET /health/{key}/benefit-grants
     * 获取参保人所有权益发放记录
     */
    @GetMapping("/{key}/benefit-grants")
    public ApiResponse<List<BenefitGrantDto>> getBenefitGrants(@PathVariable String key) {
        return ApiResponse.ok(benefitService.getGrantsByPersonaKey(key));
    }

    @GetMapping("/{key}/benefits/active")
    public ApiResponse<List<UnlockedBenefit>> getActiveUnlockedBenefits(@PathVariable String key) {
        return ApiResponse.ok(unlockedBenefitService.getActiveByUser(key));
    }

    @GetMapping("/{key}/benefits/history")
    public ApiResponse<List<UnlockedBenefit>> getUnlockedBenefitHistory(@PathVariable String key) {
        return ApiResponse.ok(unlockedBenefitService.getHistoryByUser(key));
    }
}
