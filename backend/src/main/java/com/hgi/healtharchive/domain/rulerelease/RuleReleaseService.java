package com.hgi.healtharchive.domain.rulerelease;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RuleReleaseService {

    private static final Set<String> ALLOWED_PACKAGES = Set.of("CFE", "CAREGAP", "PATHWAY", "PIPELINE");
    private static final Set<String> ALLOWED_SCOPE_TYPES = Set.of("GLOBAL", "CITY", "ORG", "PILOT");
    private static final Set<String> ALLOWED_ACTIONS = Set.of("RELEASE", "ROLLBACK");

    private final RulePackageRepository packageRepository;
    private final RulePackageVersionRepository versionRepository;
    private final RuleReleaseRecordRepository releaseRecordRepository;
    private final RuleActiveReleaseRepository activeReleaseRepository;

    public List<RulePackage> listPackages() {
        return packageRepository.findAll().stream()
                .sorted((a, b) -> a.getPackageCode().compareToIgnoreCase(b.getPackageCode()))
                .toList();
    }

    public List<RulePackageVersion> listVersions(String packageCode) {
        RulePackage rulePackage = getPackage(packageCode);
        return versionRepository.findByPackageIdOrderByCreatedAtDesc(rulePackage.getId());
    }

    public Optional<RuleActiveRelease> findActiveRelease(String packageCode, String environment, String scopeType, String scopeKey) {
        RulePackage rulePackage = getPackage(packageCode);
        return activeReleaseRepository.findByPackageIdAndEnvironmentAndScopeTypeAndScopeKey(
                rulePackage.getId(), normalizeEnvironment(environment), normalizeScopeType(scopeType), normalizeScopeKey(scopeKey));
    }

    public List<RuleActiveRelease> findActiveReleases(String packageCode, String environment) {
        RulePackage rulePackage = getPackage(packageCode);
        return activeReleaseRepository.findByPackageIdAndEnvironmentOrderByScopePriorityDescScopeTypeAscScopeKeyAsc(
                rulePackage.getId(), normalizeEnvironment(environment));
    }

    public String resolveActiveVersion(String packageCode, String environment, String scopeType, String scopeKey) {
        RuleActiveRelease activeRelease = findActiveRelease(packageCode, environment, scopeType, scopeKey)
                .orElseThrow(() -> new IllegalStateException(
                        "No active rule version for package=%s environment=%s scope=%s/%s"
                                .formatted(packageCode, normalizeEnvironment(environment), normalizeScopeType(scopeType), normalizeScopeKey(scopeKey))));
        RulePackageVersion version = versionRepository.findById(activeRelease.getVersionId())
                .orElseThrow(() -> new IllegalStateException("Active release version not found: " + activeRelease.getVersionId()));
        return version.getVersionCode();
    }

    @Transactional
    public RuleReleaseRecord release(String packageCode, String versionCode, String environment, String scopeType, String scopeKey,
                                     String operator, String note, String requestId) {
        RulePackage rulePackage = getPackage(packageCode);
        RulePackageVersion targetVersion = getVersion(rulePackage, versionCode);
        RuleActiveRelease activeRelease = activeReleaseRepository.findByPackageIdAndEnvironmentAndScopeTypeAndScopeKey(
                        rulePackage.getId(), normalizeEnvironment(environment), normalizeScopeType(scopeType), normalizeScopeKey(scopeKey))
                .orElse(null);

        Long fromVersionId = activeRelease != null ? activeRelease.getVersionId() : null;
        if (activeRelease == null) {
            activeRelease = new RuleActiveRelease();
            activeRelease.setPackageId(rulePackage.getId());
            activeRelease.setEnvironment(normalizeEnvironment(environment));
            activeRelease.setScopeType(normalizeScopeType(scopeType));
            activeRelease.setScopeKey(normalizeScopeKey(scopeKey));
        }
        String normalizedEnvironment = normalizeEnvironment(environment);
        String normalizedScopeType = normalizeScopeType(scopeType);
        String normalizedScopeKey = normalizeScopeKey(scopeKey);
        detectScopeConflict(rulePackage, normalizedEnvironment, normalizedScopeType, normalizedScopeKey);

        if (!targetVersion.getId().equals(activeRelease.getVersionId())) {
            activeRelease.setVersionId(targetVersion.getId());
            activeRelease.setScopePriority(scopePriority(normalizedScopeType));
            activeRelease.setUpdatedBy(blankToSystem(operator));
            activeRelease.setUpdatedAt(LocalDateTime.now());
            activeReleaseRepository.save(activeRelease);
        } else if (activeRelease.getScopePriority() == null || activeRelease.getScopePriority() != scopePriority(normalizedScopeType)) {
            activeRelease.setScopePriority(scopePriority(normalizedScopeType));
            activeReleaseRepository.save(activeRelease);
        }

        RuleReleaseRecord record = new RuleReleaseRecord();
        record.setPackageId(rulePackage.getId());
        record.setFromVersionId(fromVersionId);
        record.setToVersionId(targetVersion.getId());
        record.setReleaseAction(requireAction("RELEASE"));
        record.setEnvironment(normalizedEnvironment);
        record.setScopeType(normalizedScopeType);
        record.setScopeKey(normalizedScopeKey);
        record.setScopePriority(scopePriority(normalizedScopeType));
        record.setScopeNote(scopeCoverageNote(rulePackage, normalizedEnvironment, normalizedScopeType, normalizedScopeKey));
        record.setReleasedBy(blankToSystem(operator));
        record.setReleaseNote(note);
        record.setRequestId(resolveRequestId(requestId));
        return releaseRecordRepository.save(record);
    }

    @Transactional
    public RuleReleaseRecord rollback(String packageCode, String targetVersionCode, String environment, String scopeType, String scopeKey,
                                      String operator, String note, String requestId) {
        RulePackage rulePackage = getPackage(packageCode);
        RulePackageVersion targetVersion = getVersion(rulePackage, targetVersionCode);
        String normalizedEnvironment = normalizeEnvironment(environment);
        String normalizedScopeType = normalizeScopeType(scopeType);
        String normalizedScopeKey = normalizeScopeKey(scopeKey);
        RuleActiveRelease activeRelease = activeReleaseRepository.findByPackageIdAndEnvironmentAndScopeTypeAndScopeKey(
                        rulePackage.getId(), normalizedEnvironment, normalizedScopeType, normalizedScopeKey)
                .orElseThrow(() -> new IllegalStateException(
                        "No active release to rollback for package=%s environment=%s scope=%s/%s"
                                .formatted(rulePackage.getPackageCode(), normalizedEnvironment,
                                        normalizedScopeType, normalizedScopeKey)));

        if (targetVersion.getId().equals(activeRelease.getVersionId())) {
            throw new IllegalStateException("Rollback target version is already active: " + targetVersionCode);
        }

        Long fromVersionId = activeRelease.getVersionId();
        activeRelease.setVersionId(targetVersion.getId());
        activeRelease.setScopePriority(scopePriority(normalizedScopeType));
        activeRelease.setUpdatedBy(blankToSystem(operator));
        activeRelease.setUpdatedAt(LocalDateTime.now());
        activeReleaseRepository.save(activeRelease);

        RuleReleaseRecord record = new RuleReleaseRecord();
        record.setPackageId(rulePackage.getId());
        record.setFromVersionId(fromVersionId);
        record.setToVersionId(targetVersion.getId());
        record.setReleaseAction(requireAction("ROLLBACK"));
        record.setEnvironment(normalizedEnvironment);
        record.setScopeType(normalizedScopeType);
        record.setScopeKey(normalizedScopeKey);
        record.setScopePriority(scopePriority(normalizedScopeType));
        record.setScopeNote(scopeCoverageNote(rulePackage, normalizedEnvironment, normalizedScopeType, normalizedScopeKey));
        record.setReleasedBy(blankToSystem(operator));
        record.setReleaseNote(note);
        record.setRequestId(resolveRequestId(requestId));
        return releaseRecordRepository.save(record);
    }

    public String versionCode(Long versionId) {
        if (versionId == null) {
            return null;
        }
        return versionRepository.findById(versionId)
                .map(RulePackageVersion::getVersionCode)
                .orElse(null);
    }

    private RulePackage getPackage(String packageCode) {
        String normalized = requirePackageCode(packageCode);
        return packageRepository.findByPackageCode(normalized)
                .orElseThrow(() -> new IllegalArgumentException("Rule package not found: " + normalized));
    }

    private RulePackageVersion getVersion(RulePackage rulePackage, String versionCode) {
        if (versionCode == null || versionCode.isBlank()) {
            throw new IllegalArgumentException("versionCode is required");
        }
        return versionRepository.findByPackageIdAndVersionCode(rulePackage.getId(), versionCode.trim())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Rule version not found: %s@%s".formatted(rulePackage.getPackageCode(), versionCode.trim())));
    }

    private String requirePackageCode(String packageCode) {
        if (packageCode == null || packageCode.isBlank()) {
            throw new IllegalArgumentException("packageCode is required");
        }
        String normalized = packageCode.trim().toUpperCase();
        if (!ALLOWED_PACKAGES.contains(normalized)) {
            throw new IllegalArgumentException("Unsupported packageCode: " + packageCode);
        }
        return normalized;
    }

    private String normalizeEnvironment(String environment) {
        if (environment == null || environment.isBlank()) {
            throw new IllegalArgumentException("environment is required");
        }
        return environment.trim().toLowerCase();
    }

    private String normalizeScopeType(String scopeType) {
        String normalized = (scopeType == null || scopeType.isBlank()) ? "GLOBAL" : scopeType.trim().toUpperCase();
        if (!ALLOWED_SCOPE_TYPES.contains(normalized)) {
            throw new IllegalArgumentException("Unsupported scopeType: " + scopeType);
        }
        return normalized;
    }

    private String normalizeScopeKey(String scopeKey) {
        return (scopeKey == null || scopeKey.isBlank()) ? "default" : scopeKey.trim();
    }

    private void validateScopeBoundary(String scopeType, String scopeKey) {
        if (!"GLOBAL".equals(scopeType) && "default".equals(scopeKey)) {
            throw new IllegalArgumentException("scopeKey is required for scopeType=" + scopeType);
        }
    }

    private String blankToSystem(String operator) {
        return operator == null || operator.isBlank() ? "system" : operator.trim();
    }

    private String resolveRequestId(String requestId) {
        return (requestId == null || requestId.isBlank()) ? UUID.randomUUID().toString() : requestId.trim();
    }

    private String requireAction(String action) {
        if (!ALLOWED_ACTIONS.contains(action)) {
            throw new IllegalArgumentException("Unsupported release action: " + action);
        }
        return action;
    }

    private int scopePriority(String scopeType) {
        return switch (scopeType) {
            case "PILOT" -> 400;
            case "ORG" -> 300;
            case "CITY" -> 200;
            default -> 100;
        };
    }

    private void detectScopeConflict(RulePackage rulePackage, String environment, String scopeType, String scopeKey) {
        validateScopeBoundary(scopeType, scopeKey);
        List<RuleActiveRelease> actives = activeReleaseRepository.findByPackageIdAndEnvironmentOrderByScopePriorityDescScopeTypeAscScopeKeyAsc(
                rulePackage.getId(), environment);
        Map<String, RuleActiveRelease> exact = new LinkedHashMap<>();
        for (RuleActiveRelease active : actives) {
            exact.put(active.getScopeType() + ":" + active.getScopeKey(), active);
        }
        String exactKey = scopeType + ":" + scopeKey;
        if (exact.containsKey(exactKey)) {
            return;
        }
    }

    private String scopeCoverageNote(RulePackage rulePackage, String environment, String scopeType, String scopeKey) {
        List<RuleActiveRelease> actives = activeReleaseRepository.findByPackageIdAndEnvironmentOrderByScopePriorityDescScopeTypeAscScopeKeyAsc(
                rulePackage.getId(), environment);
        return actives.stream()
                .filter(active -> switch (scopeType) {
                    case "PILOT" -> "ORG".equals(active.getScopeType()) || "CITY".equals(active.getScopeType()) || "GLOBAL".equals(active.getScopeType());
                    case "ORG" -> "CITY".equals(active.getScopeType()) || "GLOBAL".equals(active.getScopeType());
                    case "CITY" -> "GLOBAL".equals(active.getScopeType());
                    default -> false;
                })
                .findFirst()
                .map(active -> "Overrides " + active.getScopeType() + "/" + active.getScopeKey())
                .orElse(null);
    }
}
