package com.hgi.healtharchive.domain.kpi;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class KpiDrillService {

    private final HealthProfileRepository healthProfileRepo;
    private final FollowupTaskRepository followupTaskRepo;
    private final CareGapInstanceRepository careGapInstanceRepo;
    private final CareGapDefRepository careGapDefRepo;

    public Map<String, Object> drillResidents(String doctorKey, String metricCode, String periodMonth) {
        YearMonth ym = YearMonth.parse(periodMonth);
        if (!List.of("b1", "b2", "b4").contains(metricCode)) {
            return unsupported(doctorKey, metricCode, periodMonth);
        }

        List<HealthProfile> residents = healthProfileRepo.findByDoctorKey(doctorKey).stream()
                .sorted(Comparator.comparing(HealthProfile::getPersonaKey))
                .toList();

        List<Map<String, Object>> rows = switch (metricCode) {
            case "b1" -> buildB1Rows(doctorKey, ym, residents);
            case "b2" -> buildB2Rows(ym, residents);
            case "b4" -> buildB4Rows(doctorKey, ym, residents);
            default -> List.of();
        };

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("doctorKey", doctorKey);
        result.put("metricCode", metricCode);
        result.put("period", periodMonth);
        result.put("supported", true);
        result.put("message", null);
        result.put("residents", rows);
        return result;
    }

    private Map<String, Object> unsupported(String doctorKey, String metricCode, String periodMonth) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("doctorKey", doctorKey);
        result.put("metricCode", metricCode);
        result.put("period", periodMonth);
        result.put("supported", false);
        result.put("message", "该维度暂不支持居民级下钻");
        result.put("residents", List.of());
        return result;
    }

    private List<Map<String, Object>> buildB1Rows(String doctorKey, YearMonth ym, List<HealthProfile> residents) {
        List<FollowupTask> doctorTasks = followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(task -> task.getDueDate() != null && YearMonth.from(task.getDueDate()).equals(ym))
                .toList();
        return residents.stream()
                .map(profile -> {
                    List<FollowupTask> tasks = doctorTasks.stream()
                            .filter(task -> profile.getPersonaKey().equals(task.getPatientKey()))
                            .toList();
                    int denominator = tasks.size();
                    int numerator = (int) tasks.stream()
                            .filter(task -> "completed".equals(task.getStatus()))
                            .count();
                    return residentRow(profile, numerator, denominator, denominator > 0 ? (double) numerator / denominator : 1.0);
                })
                .filter(row -> ((Integer) row.get("denominator")) > 0)
                .sorted(Comparator.comparingDouble(row -> ((Number) row.get("currentRate")).doubleValue()))
                .toList();
    }

    private List<Map<String, Object>> buildB2Rows(YearMonth ym, List<HealthProfile> residents) {
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();
        Set<String> denominatorCodes = careGapDefRepo.findByIncludeInDenominatorTrue().stream()
                .map(CareGapDef::getGapCode)
                .collect(Collectors.toSet());

        List<Map<String, Object>> rows = new ArrayList<>();
        for (HealthProfile profile : residents) {
            int denominator = 0;
            int numerator = 0;
            for (CareGapInstance inst : careGapInstanceRepo.findByPersonaKey(profile.getPersonaKey())) {
                if (!denominatorCodes.contains(inst.getGapCode())) {
                    continue;
                }
                if ("EXEMPT".equals(inst.getStatus()) || "WAIVED".equals(inst.getStatus())) {
                    continue;
                }
                boolean dueThisPeriod = inst.getDueDate() != null
                        && !inst.getDueDate().isBefore(start)
                        && !inst.getDueDate().isAfter(end);
                boolean overdue = "OVERDUE".equals(inst.getStatus());
                boolean closedThisPeriod = "CLOSED".equals(inst.getStatus())
                        && inst.getUpdatedAt() != null
                        && !inst.getUpdatedAt().toLocalDate().isBefore(start)
                        && !inst.getUpdatedAt().toLocalDate().isAfter(end);
                if (!dueThisPeriod && !overdue && !closedThisPeriod) {
                    continue;
                }
                denominator++;
                if ("CLOSED".equals(inst.getStatus())) {
                    numerator++;
                }
            }
            if (denominator > 0) {
                rows.add(residentRow(profile, numerator, denominator, (double) numerator / denominator));
            }
        }
        rows.sort(Comparator.comparingDouble(row -> ((Number) row.get("currentRate")).doubleValue()));
        return rows;
    }

    private List<Map<String, Object>> buildB4Rows(String doctorKey, YearMonth ym, List<HealthProfile> residents) {
        List<FollowupTask> doctorTasks = followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(task -> "completed".equals(task.getStatus()))
                .filter(task -> task.getDueDate() != null && YearMonth.from(task.getDueDate()).equals(ym))
                .toList();
        return residents.stream()
                .map(profile -> {
                    List<FollowupTask> tasks = doctorTasks.stream()
                            .filter(task -> profile.getPersonaKey().equals(task.getPatientKey()))
                            .toList();
                    int denominator = tasks.size();
                    int numerator = (int) tasks.stream()
                            .filter(task -> task.getLastVisitDate() != null && task.getDueDate() != null && !task.getLastVisitDate().isAfter(task.getDueDate()))
                            .count();
                    return residentRow(profile, numerator, denominator, denominator > 0 ? (double) numerator / denominator : 1.0);
                })
                .filter(row -> ((Integer) row.get("denominator")) > 0)
                .sorted(Comparator.comparingDouble(row -> ((Number) row.get("currentRate")).doubleValue()))
                .toList();
    }

    private Map<String, Object> residentRow(HealthProfile profile, int numerator, int denominator, double currentRate) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("personaKey", profile.getPersonaKey());
        row.put("residentName", profile.getName());
        row.put("teamName", profile.getTeamName());
        row.put("numerator", numerator);
        row.put("denominator", denominator);
        row.put("currentRate", round2(currentRate));
        row.put("targetRate", 1.0);
        row.put("gapRate", round2(Math.max(0.0, 1.0 - currentRate)));
        return row;
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
