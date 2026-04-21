package com.hgi.healtharchive.domain.crossend;

import org.springframework.stereotype.Component;

import java.util.stream.Collectors;

/**
 * MVP narrative implementation: template-based, zero token cost, zero external dependency.
 * Generates Chinese health narrative from real structured data.
 */
@Component
public class TemplateNarrativeClient implements NarrativeClient {

    @Override
    public String generateNarrative(NarrativeInput input) {
        var sb = new StringBuilder(input.personaName() + "，");

        boolean hasMissed = !input.missedItems().isEmpty();
        boolean hasUpcoming = !input.upcomingItems().isEmpty();
        boolean hasTrends = !input.trends().isEmpty();

        if (!hasMissed && !hasUpcoming) {
            sb.append("近期健康状况良好，请继续保持。");
            return sb.toString();
        }

        if (hasMissed) {
            sb.append("有").append(input.missedItems().size()).append("项待关注：");
            sb.append(input.missedItems().stream()
                .map(ContextualSummaryDto.MissedItemDto::getTitle)
                .collect(Collectors.joining("、")));
            sb.append("。");
        }

        if (hasUpcoming) {
            var first = input.upcomingItems().get(0);
            if (input.upcomingItems().size() == 1) {
                sb.append("近期有").append(first.getTitle()).append("（").append(first.getDateLabel()).append("）。");
            } else {
                sb.append("近期有").append(first.getTitle());
                sb.append("等").append(input.upcomingItems().size()).append("项安排。");
            }
        }

        if (hasTrends) {
            var trend = input.trends().get(0);
            if ("up".equals(trend.getDirection())) {
                sb.append(trend.getLabel()).append("近期偏高，需关注。");
            }
        }

        return sb.toString();
    }
}
