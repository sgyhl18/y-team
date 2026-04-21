package com.hgi.healtharchive.domain.crossend;

import lombok.Data;
import java.util.List;

@Data
public class ContextualSummaryDto {

    private int timeWindowDays;
    private String aiNarrative;
    private List<MissedItemDto> missedItems;
    private List<UpcomingItemDto> upcomingItems;
    private List<TrendDto> trends;
    private ScoreDeltaDto scoreDelta;
    private List<SuggestedActionDto> suggestedActions;

    @Data
    public static class MissedItemDto {
        private String id;
        private String personaKey;
        private String personaName;
        private String type;        // care-confirm | task | vital-missing | followup
        private String title;
        private int daysAgo;
        private String actionLabel;
        private String actionPage;
    }

    @Data
    public static class UpcomingItemDto {
        private String id;
        private String personaKey;
        private String personaName;
        private String type;
        private String title;
        private int daysFromNow;
        private String dateLabel;
    }

    @Data
    public static class TrendDto {
        private String label;
        private String direction;   // up | down | stable
        private String value;
    }

    @Data
    public static class ScoreDeltaDto {
        private Integer hDelta;
        private Integer pDelta;
    }

    @Data
    public static class SuggestedActionDto {
        private String label;
        private String page;
        private String iconType;    // activity | check | calendar | chat
    }
}
