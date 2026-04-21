package com.hgi.healtharchive.domain.ltcshared;

import com.hgi.healtharchive.common.ApiResponse;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * LTC 健康检查端点。
 * 用于验证 /ltc/** 路由可达性和 LtcAuthScope 提取结果。
 */
@RestController
@RequestMapping("/ltc")
public class LtcHealthController {

    @GetMapping("/health")
    public ApiResponse<Map<String, Object>> health(Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        return ApiResponse.ok(Map.of(
                "status", "UP",
                "role", scope.getRole(),
                "userKey", scope.getUserKey(),
                "orgType", scope.getOrgType() != null ? scope.getOrgType() : "N/A",
                "orgKey", scope.getOrgKey() != null ? scope.getOrgKey() : "N/A",
                "isInstitutionUser", scope.isInstitutionUser()
        ));
    }
}
