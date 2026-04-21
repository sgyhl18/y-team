package com.hgi.healtharchive.domain.caregap;

import lombok.*;
import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapSummaryDto {
    private long total;
    private long due;
    private long overdue;
    private long closedThisMonth;
    private double closeRate;
    private List<ByGapCode> byGapCode;

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ByGapCode {
        private String gapCode;
        private String gapName;
        private long total;
        private long overdue;
        private long closed;
    }
}
