package com.hgi.healtharchive.domain.med;
import lombok.Data;
import java.util.List;

@Data
public class MedKpiTeamStatDto {
    private String teamName, period;
    private List<Metric> metrics;

    @Data
    public static class Metric {
        private String key, label, unit;
        private double value, target;
    }
}
