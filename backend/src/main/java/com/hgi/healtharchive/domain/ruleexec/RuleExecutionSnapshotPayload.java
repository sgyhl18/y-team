package com.hgi.healtharchive.domain.ruleexec;

import java.util.List;
import java.util.Map;

public record RuleExecutionSnapshotPayload(
        String targetKey,
        String executionType,
        String ruleVersion,
        String triggerSource,
        String operator,
        Map<String, Object> profileSummary,
        Map<String, Object> chronicSummary,
        Map<String, Object> latestVitalsSummary,
        Map<String, Object> careGapSummary,
        Map<String, Object> taskSummary,
        List<Map<String, Object>> taskOrigins,
        Map<String, Object> pathwaySummary
) {
}
