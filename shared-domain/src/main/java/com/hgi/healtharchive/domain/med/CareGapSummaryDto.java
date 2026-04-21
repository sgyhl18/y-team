package com.hgi.healtharchive.domain.med;
import lombok.Data;
import java.util.List;

@Data
public class CareGapSummaryDto {
    private int overallRate, totalInstances, overdueInstances, warningInstances;
    private List<Metric> metrics;

    @Data
    public static class Metric {
        private String label, unit;
        private int value, target;
        public Metric(String label, int value, int target, String unit) {
            this.label = label; this.value = value;
            this.target = target; this.unit = unit;
        }
    }
}
