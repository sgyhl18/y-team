package com.hgi.healtharchive.domain.specialistsummary;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

/**
 * V2.2.1-rev S53: SpecialistFollowupPlan 白名单校验器（中风险 2 修复）。
 *
 * 规则：
 *   - null / 空 plan 允许（摘要 note 即可，不强制填 plan）
 *   - cycle / metric.type / medAdjust.action / responsibility 必须在白名单内
 *   - metric.target / medAdjust.drug 允许任意字符串但长度受限
 *   - note 长度 ≤ 500 字
 *
 * 校验失败统一返回 400 + 业务可读中文错误消息。
 */
@Component
public class SpecialistFollowupPlanValidator {

    private static final int MAX_TARGET_LENGTH = 100;
    private static final int MAX_DRUG_LENGTH = 200;
    private static final int MAX_NOTE_LENGTH = 500;
    private static final int MAX_METRICS_SIZE = 10;
    private static final int MAX_MED_ADJUSTS_SIZE = 10;

    public void validate(SpecialistFollowupPlan plan) {
        if (plan == null) {
            return;  // null 允许（plan 选填）
        }

        List<String> errors = new ArrayList<>();

        // 1. cycle 白名单
        if (plan.cycle() != null && !plan.cycle().isBlank()
                && !SpecialistFollowupPlan.ALLOWED_CYCLES.contains(plan.cycle())) {
            errors.add("cycle 非法：" + plan.cycle()
                    + "（允许：" + String.join("/", SpecialistFollowupPlan.ALLOWED_CYCLES) + "）");
        }

        // 2. metrics 白名单 + 长度
        if (plan.metrics() != null) {
            if (plan.metrics().size() > MAX_METRICS_SIZE) {
                errors.add("metrics 最多 " + MAX_METRICS_SIZE + " 项");
            }
            for (SpecialistFollowupPlan.MonitorMetric m : plan.metrics()) {
                if (m.type() == null || !SpecialistFollowupPlan.ALLOWED_METRIC_TYPES.contains(m.type())) {
                    errors.add("metrics.type 非法：" + (m.type() == null ? "null" : m.type()));
                }
                if (m.target() != null && m.target().length() > MAX_TARGET_LENGTH) {
                    errors.add("metrics.target 超过 " + MAX_TARGET_LENGTH + " 字");
                }
            }
        }

        // 3. medAdjust 白名单 + 长度
        if (plan.medAdjust() != null) {
            if (plan.medAdjust().size() > MAX_MED_ADJUSTS_SIZE) {
                errors.add("medAdjust 最多 " + MAX_MED_ADJUSTS_SIZE + " 项");
            }
            for (SpecialistFollowupPlan.MedicationAdjust adj : plan.medAdjust()) {
                if (adj.action() == null || !SpecialistFollowupPlan.ALLOWED_MED_ACTIONS.contains(adj.action())) {
                    errors.add("medAdjust.action 非法：" + (adj.action() == null ? "null" : adj.action()));
                }
                if (adj.drug() != null && adj.drug().length() > MAX_DRUG_LENGTH) {
                    errors.add("medAdjust.drug 超过 " + MAX_DRUG_LENGTH + " 字");
                }
            }
        }

        // 4. responsibility 白名单
        if (plan.responsibility() != null && !plan.responsibility().isBlank()
                && !SpecialistFollowupPlan.ALLOWED_RESPONSIBILITIES.contains(plan.responsibility())) {
            errors.add("responsibility 非法：" + plan.responsibility()
                    + "（允许：" + String.join("/", SpecialistFollowupPlan.ALLOWED_RESPONSIBILITIES) + "）");
        }

        // 5. note 长度
        if (plan.note() != null && plan.note().length() > MAX_NOTE_LENGTH) {
            errors.add("note 超过 " + MAX_NOTE_LENGTH + " 字");
        }

        if (!errors.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "followupPlan 校验失败：" + String.join("; ", errors));
        }
    }
}
