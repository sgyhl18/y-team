package com.hgi.healtharchive.domain.crossend;

import com.hgi.healtharchive.domain.profile.HealthProfile;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

/**
 * Contextual health summary for the insured person's home page.
 * S9-MA: Real data aggregation + provider-agnostic NarrativeClient.
 *
 * - 6 structured fields: from RealDataAggregator (vitals + tasks + appointments)
 * - aiNarrative: from NarrativeClient (MVP = template-based, future = Claude API)
 * - scoreDelta: from RealDataAggregator using recent hgi_scores delta
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ContextualSummaryService {

    private final RealDataAggregator aggregator;
    private final NarrativeClient narrativeClient;

    @Cacheable(value = "contextualSummary", key = "#personaKey + '_' + #since")
    public ContextualSummaryDto getSummary(String personaKey, long since) {
        // 1. Aggregate real data from 3 sources
        RealDataAggregator.AggregatedData data = aggregator.aggregate(personaKey, since);

        // 2. Generate narrative via provider-agnostic interface
        HealthProfile profile = aggregator.getProfile(personaKey);
        String personaName = profile != null ? profile.getName() : personaKey;
        String narrative;
        try {
            narrative = narrativeClient.generateNarrative(new NarrativeClient.NarrativeInput(
                personaName, data.missedItems(), data.upcomingItems(), data.trends()));
        } catch (Exception e) {
            log.warn("[HYBRID fallback] narrative generation failed for {}: {}", personaKey, e.getMessage());
            narrative = personaName + "，近期健康状况良好。";
        }

        // 3. Assemble DTO (contract unchanged, frontend zero changes)
        ContextualSummaryDto dto = new ContextualSummaryDto();
        dto.setTimeWindowDays(data.timeWindowDays());
        dto.setAiNarrative(narrative);
        dto.setMissedItems(data.missedItems());
        dto.setUpcomingItems(data.upcomingItems());
        dto.setTrends(data.trends());
        dto.setScoreDelta(data.scoreDelta());
        dto.setSuggestedActions(data.suggestedActions());
        return dto;
    }
}
