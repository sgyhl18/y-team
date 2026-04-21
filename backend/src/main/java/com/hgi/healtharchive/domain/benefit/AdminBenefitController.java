package com.hgi.healtharchive.domain.benefit;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/admin/benefits")
@RequiredArgsConstructor
public class AdminBenefitController {

    private final BenefitService benefitService;

    /**
     * GET /admin/benefits
     * 获取所有权益发放记录（管理员台账）
     */
    @GetMapping
    public ApiResponse<List<BenefitGrantDto>> getAllGrants() {
        return ApiResponse.ok(benefitService.getAllGrants());
    }

    /**
     * POST /admin/benefits/manual
     * 管理员手动发放权益
     */
    @PostMapping("/manual")
    public ApiResponse<BenefitGrantDto> manualGrant(
            @RequestBody ManualGrantRequest request,
            @RequestHeader(value = "X-Admin-Name", defaultValue = "管理员") String adminName) {
        return ApiResponse.ok(benefitService.manualGrant(request, adminName));
    }
}
