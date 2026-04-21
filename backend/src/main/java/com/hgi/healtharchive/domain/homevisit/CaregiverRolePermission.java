package com.hgi.healtharchive.domain.homevisit;

import java.util.List;
import java.util.Locale;
import java.util.Set;

public final class CaregiverRolePermission {

    private CaregiverRolePermission() {
    }

    public static boolean canAccess(String serviceCategory, List<String> roleTags) {
        Set<String> allowed = switch (serviceCategory) {
            case "生活照护" -> Set.of("CARE", "照护师");
            case "临床护理", "指标监测" -> Set.of("NURSE", "护士", "照护师", "CARE");
            case "康复" -> Set.of("PT", "OT", "康复师");
            case "其他" -> Set.of("CARE", "NURSE", "PT", "OT", "照护师", "护士", "康复师");
            default -> Set.of("CARE", "照护师");
        };
        return roleTags.stream().anyMatch(allowed::contains);
    }

    public static List<String> normalizeRoleTags(CaregiverProfile profile) {
        if (profile == null) {
            return List.of("CARE", "照护师");
        }
        if (profile.getTags() != null && !profile.getTags().isBlank()) {
            return java.util.Arrays.stream(profile.getTags().split(","))
                    .map(String::trim)
                    .filter(tag -> !tag.isBlank())
                    .map(CaregiverRolePermission::normalizeTag)
                    .distinct()
                    .toList();
        }
        if (profile.getCertLevel() != null && !profile.getCertLevel().isBlank()) {
            return List.of(normalizeTag(profile.getCertLevel()));
        }
        return List.of("CARE", "照护师");
    }

    private static String normalizeTag(String raw) {
        String text = raw.trim();
        String upper = text.toUpperCase(Locale.ROOT);
        if (upper.contains("PT") || text.contains("康复")) return "PT";
        if (upper.contains("OT")) return "OT";
        if (upper.contains("NURSE") || text.contains("护士")) return "NURSE";
        if (text.contains("药")) return "NURSE";
        if (upper.contains("CARE") || text.contains("照护")) return "CARE";
        return text;
    }
}
