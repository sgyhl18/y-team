package com.hgi.healtharchive.domain.rulerelease;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/rule-release")
@RequiredArgsConstructor
public class RuleReleaseAdminController {

    private final RuleReleaseService ruleReleaseService;
    private final RulePackageVersionRepository versionRepository;
    private final RulePackageRepository packageRepository;
    private final RuleVersionResolver versionResolver;

    @GetMapping("/packages")
    public ApiResponse<List<RulePackage>> getPackages() {
        return ApiResponse.ok(ruleReleaseService.listPackages());
    }

    @GetMapping("/packages/{packageCode}/versions")
    public ApiResponse<List<RulePackageVersion>> getVersions(@PathVariable String packageCode) {
        return ApiResponse.ok(ruleReleaseService.listVersions(packageCode));
    }

    @GetMapping("/active")
    public ApiResponse<Map<String, Object>> getActiveRelease(
            @RequestParam String packageCode,
            @RequestParam(required = false, defaultValue = "") String environment,
            @RequestParam(required = false, defaultValue = "GLOBAL") String scopeType,
            @RequestParam(required = false, defaultValue = "default") String scopeKey) {
        String runtimeEnv = environment.isBlank() ? versionResolver.currentEnvironment() : environment;
        RuleActiveRelease activeRelease = ruleReleaseService.findActiveRelease(packageCode, runtimeEnv, scopeType, scopeKey)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Active release not found for %s@%s".formatted(packageCode, runtimeEnv)));
        RulePackage rulePackage = packageRepository.findById(activeRelease.getPackageId())
                .orElseThrow(() -> new IllegalArgumentException("Rule package not found: " + activeRelease.getPackageId()));
        RulePackageVersion version = versionRepository.findById(activeRelease.getVersionId())
                .orElseThrow(() -> new IllegalArgumentException("Rule version not found: " + activeRelease.getVersionId()));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("packageCode", rulePackage.getPackageCode());
        result.put("versionCode", version.getVersionCode());
        result.put("environment", activeRelease.getEnvironment());
        result.put("scopeType", activeRelease.getScopeType());
        result.put("scopeKey", activeRelease.getScopeKey());
        result.put("scopePriority", activeRelease.getScopePriority());
        result.put("updatedBy", activeRelease.getUpdatedBy());
        result.put("updatedAt", activeRelease.getUpdatedAt());
        return ApiResponse.ok(result);
    }

    @GetMapping("/active/scopes")
    public ApiResponse<List<Map<String, Object>>> getActiveScopes(
            @RequestParam String packageCode,
            @RequestParam(required = false, defaultValue = "") String environment) {
        String runtimeEnv = environment.isBlank() ? versionResolver.currentEnvironment() : environment;
        List<Map<String, Object>> result = ruleReleaseService.findActiveReleases(packageCode, runtimeEnv).stream()
                .map(activeRelease -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("packageCode", packageCode.toUpperCase());
                    row.put("versionCode", versionCode(activeRelease.getVersionId()));
                    row.put("environment", activeRelease.getEnvironment());
                    row.put("scopeType", activeRelease.getScopeType());
                    row.put("scopeKey", activeRelease.getScopeKey());
                    row.put("scopePriority", activeRelease.getScopePriority());
                    row.put("updatedBy", activeRelease.getUpdatedBy());
                    row.put("updatedAt", activeRelease.getUpdatedAt());
                    return row;
                })
                .toList();
        return ApiResponse.ok(result);
    }

    @PostMapping("/release")
    public ApiResponse<Map<String, Object>> release(@RequestBody ReleaseRequest request, Authentication auth) {
        RuleReleaseRecord record = ruleReleaseService.release(
                request.packageCode(),
                request.versionCode(),
                request.environment(),
                request.scopeType(),
                request.scopeKey(),
                operator(auth),
                request.note(),
                request.requestId());
        return ApiResponse.ok(toReleaseResponse(record, request.packageCode()));
    }

    @PostMapping("/rollback")
    public ApiResponse<Map<String, Object>> rollback(@RequestBody RollbackRequest request, Authentication auth) {
        RuleReleaseRecord record = ruleReleaseService.rollback(
                request.packageCode(),
                request.targetVersionCode(),
                request.environment(),
                request.scopeType(),
                request.scopeKey(),
                operator(auth),
                request.note(),
                request.requestId());
        return ApiResponse.ok(toReleaseResponse(record, request.packageCode()));
    }

    private Map<String, Object> toReleaseResponse(RuleReleaseRecord record, String packageCode) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("packageCode", packageCode.toUpperCase());
        result.put("fromVersion", versionCode(record.getFromVersionId()));
        result.put("toVersion", versionCode(record.getToVersionId()));
        result.put("environment", record.getEnvironment());
        result.put("scopeType", record.getScopeType());
        result.put("scopeKey", record.getScopeKey());
        result.put("scopePriority", record.getScopePriority());
        result.put("scopeNote", record.getScopeNote());
        result.put("action", record.getReleaseAction());
        result.put("requestId", record.getRequestId());
        result.put("createdAt", record.getCreatedAt());
        return result;
    }

    private String versionCode(Long versionId) {
        return ruleReleaseService.versionCode(versionId);
    }

    private String operator(Authentication auth) {
        return auth != null && auth.getName() != null ? auth.getName() : "system";
    }

    public record ReleaseRequest(
            String packageCode,
            String versionCode,
            String environment,
            String scopeType,
            String scopeKey,
            String note,
            String requestId
    ) {}

    public record RollbackRequest(
            String packageCode,
            String targetVersionCode,
            String environment,
            String scopeType,
            String scopeKey,
            String note,
            String requestId
    ) {}
}
