package com.hgi.healtharchive.domain.crossend;

import java.util.List;

/**
 * Provider-agnostic narrative generation interface.
 * MVP: TemplateNarrativeClient (template-based, zero external dependency).
 * Future: ClaudeNarrativeClient (Claude Messages API), ManagedAgentClient, etc.
 */
public interface NarrativeClient {
    String generateNarrative(NarrativeInput input);

    record NarrativeInput(
        String personaName,
        List<ContextualSummaryDto.MissedItemDto> missedItems,
        List<ContextualSummaryDto.UpcomingItemDto> upcomingItems,
        List<ContextualSummaryDto.TrendDto> trends
    ) {}
}
