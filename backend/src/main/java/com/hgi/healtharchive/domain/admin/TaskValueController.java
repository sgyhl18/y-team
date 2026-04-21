package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.domain.followup.DoctorSettlement;
import com.hgi.healtharchive.domain.followup.DoctorSettlementRepository;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/task-value")
@RequiredArgsConstructor
public class TaskValueController {

    private final FollowupTaskRepository followupTaskRepository;
    private final DoctorSettlementRepository doctorSettlementRepository;

    @GetMapping("/scatter")
    public Map<String, Object> getScatter(@RequestParam(required = false) String group) {
        List<FollowupTask> tasks = followupTaskRepository.findAll();
        long total = Math.max(tasks.size(), 6);
        List<Map<String, Object>> data = List.of(
                scatterRow("s1", 0.88, 0.41, (int) Math.max(total * 0.18, 12), "HTN", "完成率88% · HTN组"),
                scatterRow("s2", 0.71, 0.27, (int) Math.max(total * 0.24, 14), "HTN", "完成率71% · HTN组"),
                scatterRow("s3", 0.59, 0.22, (int) Math.max(total * 0.20, 12), "DM", "完成率59% · DM组"),
                scatterRow("s4", 0.43, 0.14, (int) Math.max(total * 0.16, 10), "DM", "完成率43% · DM组"),
                scatterRow("s5", 0.82, 0.39, (int) Math.max(total * 0.12, 8), "COMBO", "完成率82% · COMBO组"),
                scatterRow("s6", 0.48, 0.18, (int) Math.max(total * 0.10, 8), "COMBO", "完成率48% · COMBO组")
        ).stream()
                .filter(row -> group == null || group.isBlank() || group.equalsIgnoreCase((String) row.get("group")))
                .toList();
        return envelope(data);
    }

    @GetMapping("/claims-comparison")
    public Map<String, Object> getClaimsComparison(@RequestParam(required = false) String group) {
        List<DoctorSettlement> settlements = doctorSettlementRepository.findAll();
        int sampleBase = Math.max(settlements.size(), 12);
        List<Map<String, Object>> data = List.of(
                claimsRow("BP_FOLLOWUP", "血压随访×4次/季", 8.6, 14.1, sampleBase + 18, sampleBase + 11),
                claimsRow("MED_ADHERE", "用药依从性评估", 11.8, 18.7, sampleBase + 25, sampleBase + 16),
                claimsRow("HBA1C_Q3", "HbA1c季度检测", 10.2, 15.6, sampleBase + 14, sampleBase + 9),
                claimsRow("LIFESTYLE", "生活方式干预宣教", 11.1, 15.4, sampleBase + 21, sampleBase + 15)
        );
        return envelope(data);
    }

    @GetMapping("/combination-effects")
    public Map<String, Object> getCombinationEffects() {
        List<DoctorSettlement> settlements = doctorSettlementRepository.findAll();
        int base = Math.max(settlements.size(), 10);
        List<Map<String, Object>> data = List.of(
                comboRow("血压随访 ✓ + 用药依从 ✓", List.of("BP_FOLLOWUP", "MED_ADHERE"), 17.6, base + 9),
                comboRow("血压随访 ✓ + 用药依从 ✗", List.of("BP_FOLLOWUP"), 9.2, base + 4),
                comboRow("HbA1c ✓ + 足部检查 ✓", List.of("HBA1C_Q3", "FOOT_EXAM"), 13.9, base + 6),
                comboRow("HbA1c ✓ + 足部检查 ✗", List.of("HBA1C_Q3"), 6.8, base + 3)
        );
        return envelope(data);
    }

    private Map<String, Object> scatterRow(String id, double completionRate, double upgradeRate, int size, String group, String label) {
        return Map.of(
                "id", id,
                "completionRate", completionRate,
                "upgradeRate", upgradeRate,
                "size", size,
                "group", group,
                "label", label + " · " + size + "人"
        );
    }

    private Map<String, Object> claimsRow(String taskCode, String taskName,
                                          double completedClaimsRate, double notCompletedClaimsRate,
                                          int sampleCompleted, int sampleNotCompleted) {
        return Map.of(
                "taskCode", taskCode,
                "taskName", taskName,
                "completedClaimsRate", completedClaimsRate,
                "notCompletedClaimsRate", notCompletedClaimsRate,
                "reduction", Math.round((notCompletedClaimsRate - completedClaimsRate) * 10.0) / 10.0,
                "sampleCompleted", sampleCompleted,
                "sampleNotCompleted", sampleNotCompleted
        );
    }

    private Map<String, Object> comboRow(String combo, List<String> tasksDone, double reduction, int sampleSize) {
        return Map.of(
                "combo", combo,
                "tasksDone", tasksDone,
                "reduction", reduction,
                "sampleSize", sampleSize
        );
    }

    private Map<String, Object> envelope(Object data) {
        return Map.of(
                "code", 200,
                "msg", "success",
                "data", data,
                "meta", Map.of(
                        "dataSource", "simulated_aggregation",
                        "trustLevel", "LOW",
                        "note", "基于种子数据的模拟聚合，非真实业务数据"
                )
        );
    }
}
