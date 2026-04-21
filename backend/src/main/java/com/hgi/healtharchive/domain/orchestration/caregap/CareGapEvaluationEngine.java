package com.hgi.healtharchive.domain.orchestration.caregap;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapInstanceDto;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.lab.LabResult;
import com.hgi.healtharchive.domain.lab.LabResultRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.orchestration.OrchestrationContext;
import com.hgi.healtharchive.domain.port.CareGapPort;
import com.hgi.healtharchive.domain.port.ClinicalDataPort;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class CareGapEvaluationEngine {

    private final CareGapPort careGapPort;
    private final ClinicalDataPort clinicalDataPort;
    private final ObjectMapper objectMapper;
    private final FollowupTaskRepository followupTaskRepository;
    private final LabResultRepository labResultRepository;

    private static final List<String> TERMINAL_STATUSES = List.of("CLOSED", "EXEMPT", "WAIVED", "EXPIRED");

    @Transactional
    public Map<String, Object> evaluate(String personaKey, OrchestrationContext ctx) {
        log.info("[GAP] Evaluating care gaps for {}", personaKey);
        long start = System.currentTimeMillis();

        HealthProfile profile = clinicalDataPort.findProfile(personaKey).orElse(null);
        if (profile == null) {
            log.warn("[GAP] No profile for {}, skipping", personaKey);
            return Map.of("eligible_gaps", List.of(), "skipped", "NO_PROFILE");
        }

        List<CareGapDef> allDefs = careGapPort.findEnabledDefsOrdered();
        Set<String> activeFeatures = ctx.activeFeatureCodes();
        String layerCode = ctx.primaryLayerCode();

        List<Map<String, Object>> eligibleGaps = new ArrayList<>();
        int created = 0;
        int updated = 0;
        int skipped = 0;

        for (CareGapDef def : allDefs) {
            if (Boolean.TRUE.equals(def.getDeprecated())) { skipped++; continue; }

            if (!isEligible(def, profile, activeFeatures, layerCode)) {
                skipped++;
                continue;
            }

            boolean hasActive = careGapPort.instanceExistsActiveForGap(
                    personaKey, def.getGapCode(), TERMINAL_STATUSES);

            if (!hasActive) {
                // BUG-10 auto-close 第二步（2026-04-17 波 3）：若最近 interval_days 内
                // 已有 CLOSED 实例（说明 gap 刚完成过，还在"下次该做"周期内），不重建 DUE，
                // 直接把最近 CLOSED 实例作为 eligible 返回供 UI 显示"已完成"。
                // 避免每次 pipeline run 都 create 一个新 DUE → 立即 auto-close 的 DB 污染循环。
                CareGapInstance recentClosed = findRecentClosedInstance(personaKey, def);
                if (recentClosed != null) {
                    eligibleGaps.add(toGapMap(def, recentClosed));
                    skipped++;
                    continue;
                }
                CareGapInstance instance = createInstance(personaKey, profile, def);
                careGapPort.saveInstance(instance);
                created++;
                eligibleGaps.add(toGapMap(def, instance));
            } else {
                List<CareGapInstance> activeInstances = careGapPort.findInstancesByPersonaAndGapCodeAndStatus(
                        personaKey, def.getGapCode(), "DUE");
                if (activeInstances.isEmpty()) {
                    activeInstances = careGapPort.findInstancesByPersona(personaKey).stream()
                            .filter(i -> def.getGapCode().equals(i.getGapCode()))
                            .filter(i -> !TERMINAL_STATUSES.contains(i.getStatus()))
                            .toList();
                }
                for (CareGapInstance inst : activeInstances) {
                    eligibleGaps.add(toGapMap(def, inst));
                }
                updated++;
            }
        }

        // BUG-10 auto-close 触发（2026-04-17 波 3 决策 5 选 B：evaluate 时顺便批量尝试关闭）
        // 这样化验/任务完成后，下次任意 pipeline run 就能自动把达标 gap 转 CLOSED
        int autoClosed = 0;
        try {
            autoClosed = autoCloseForPersona(personaKey);
        } catch (Exception e) {
            log.warn("[GAP] auto-close for {} failed: {}", personaKey, e.getMessage());
        }

        long elapsed = System.currentTimeMillis() - start;
        log.info("[GAP] {} gaps for {}: {} created, {} updated, {} skipped, {} auto-closed, {}ms",
                eligibleGaps.size(), personaKey, created, updated, skipped, autoClosed, elapsed);

        return Map.of(
                "eligible_gaps", eligibleGaps,
                "created", created,
                "updated", updated,
                "skipped", skipped,
                "auto_closed", autoClosed
        );
    }

    @Transactional
    public int evaluateAllCareGaps() {
        List<HealthProfile> allProfiles = clinicalDataPort.findAllProfiles();
        int total = 0;
        for (HealthProfile profile : allProfiles) {
            total += autoCloseForPersona(profile.getPersonaKey());
        }
        return total;
    }

    @Transactional
    public int autoCloseForPersona(String personaKey) {
        List<CareGapInstance> instances = careGapPort.findInstancesByPersona(personaKey);
        int closed = 0;
        for (CareGapInstance inst : instances) {
            if ("DUE".equals(inst.getStatus()) || "OVERDUE".equals(inst.getStatus())) {
                CareGapDef def = careGapPort.findDefByGapCode(inst.getGapCode()).orElse(null);
                if (def != null && shouldAutoClose(inst, def)) {
                    inst.setStatus("CLOSED");
                    inst.setClosedConditionKey("AUTO_CLOSE");
                    inst.setUpdatedAt(LocalDateTime.now());
                    careGapPort.saveInstance(inst);
                    closed++;
                }
            }
        }
        return closed;
    }

    @Transactional
    public int autoCloseEligibleCareGaps() {
        List<CareGapInstance> dueInstances = careGapPort.findInstancesByStatus("DUE");
        List<CareGapInstance> overdueInstances = careGapPort.findInstancesByStatus("OVERDUE");
        List<CareGapInstance> all = new ArrayList<>(dueInstances);
        all.addAll(overdueInstances);

        int closed = 0;
        for (CareGapInstance inst : all) {
            CareGapDef def = careGapPort.findDefByGapCode(inst.getGapCode()).orElse(null);
            if (def != null && shouldAutoClose(inst, def)) {
                inst.setStatus("CLOSED");
                inst.setClosedConditionKey("AUTO_CLOSE_BATCH");
                inst.setUpdatedAt(LocalDateTime.now());
                careGapPort.saveInstance(inst);
                closed++;
            }
        }
        return closed;
    }

    @Transactional
    public int checkAndTransitionOverdue() {
        List<CareGapInstance> dueInstances = careGapPort.findInstancesByStatus("DUE");
        int transitioned = 0;
        LocalDate today = LocalDate.now();
        for (CareGapInstance inst : dueInstances) {
            if (inst.getDueDate() != null && inst.getDueDate().isBefore(today)) {
                inst.setStatus("OVERDUE");
                inst.setUpdatedAt(LocalDateTime.now());
                careGapPort.saveInstance(inst);
                transitioned++;
            }
        }
        return transitioned;
    }

    public CareGapInstanceDto closeCareGapInstance(Long id, Map<String, String> body) {
        CareGapInstance inst = careGapPort.findInstanceById(id)
                .orElseThrow(() -> new IllegalArgumentException("Gap instance not found: " + id));
        inst.setStatus("CLOSED");
        inst.setClosedConditionKey(body.getOrDefault("conditionKey", "MANUAL_CLOSE"));
        inst.setUpdatedAt(LocalDateTime.now());
        return CareGapInstanceDto.from(careGapPort.saveInstance(inst));
    }

    public CareGapInstanceDto exemptCareGapInstance(Long id, Map<String, String> body) {
        CareGapInstance inst = careGapPort.findInstanceById(id)
                .orElseThrow(() -> new IllegalArgumentException("Gap instance not found: " + id));
        inst.setStatus("EXEMPT");
        inst.setExemptReason(body.get("reason"));
        inst.setExemptBy(body.get("operator"));
        inst.setUpdatedAt(LocalDateTime.now());
        return CareGapInstanceDto.from(careGapPort.saveInstance(inst));
    }

    public CareGapInstanceDto waiveCareGapInstance(Long id, Map<String, String> body) {
        CareGapInstance inst = careGapPort.findInstanceById(id)
                .orElseThrow(() -> new IllegalArgumentException("Gap instance not found: " + id));
        inst.setStatus("WAIVED");
        inst.setWaiverReason(body.get("reason"));
        inst.setWaiverBy(body.get("operator"));
        inst.setWaiverType(body.getOrDefault("waiverType", "CLINICAL"));
        if (body.containsKey("expiryDate")) {
            inst.setWaiverExpiryDate(LocalDate.parse(body.get("expiryDate")));
        }
        inst.setUpdatedAt(LocalDateTime.now());
        return CareGapInstanceDto.from(careGapPort.saveInstance(inst));
    }

    public CareGapInstanceDto addCareGapEvidence(Long id, Map<String, String> body) {
        CareGapInstance inst = careGapPort.findInstanceById(id)
                .orElseThrow(() -> new IllegalArgumentException("Gap instance not found: " + id));
        inst.setEvidenceJson(body.get("evidenceJson"));
        inst.setUpdatedAt(LocalDateTime.now());
        return CareGapInstanceDto.from(careGapPort.saveInstance(inst));
    }

    public int reEvaluatePendingTriggers() {
        return checkAndTransitionOverdue();
    }

    private boolean isEligible(CareGapDef def, HealthProfile profile, Set<String> activeFeatures, String layerCode) {
        String eligJson = def.getEligibilityJson();
        if (eligJson == null || eligJson.isBlank()) return true;

        try {
            JsonNode elig = objectMapper.readTree(eligJson);

            // Array 格式 eligibility: [{field, op, value}, ...]
            // seed 里绝大多数 gap 用此格式（V25/V46/V47），对齐 CFE feature 过滤
            // 业务规则由芹芹 2026-04-17 拍板：
            //   1) diagnosis→feature 8 条硬映射（HTN/DM/CHD/CKD/COPD/HF/AF/ASTHMA）
            //   2) CHD 只表示 CHD 身份，不自动外推为 ASCVD 全部子类
            //   3) 未知 value（含"胰岛素"）和未支持的 field/op，默认不触发（不 fall-through）
            if (elig.isArray()) {
                for (JsonNode cond : elig) {
                    String field = cond.path("field").asText();
                    String op = cond.path("op").asText();
                    String value = cond.path("value").asText();
                    if ("diagnosis".equals(field) && "contains".equals(op)) {
                        String requiredFeature = mapDiagnosisToFeature(value);
                        if (requiredFeature == null) {
                            // 未识别 value（含"胰岛素"）→ 保守不触发
                            return false;
                        }
                        if (!activeFeatures.contains(requiredFeature)) return false;
                    } else {
                        // 未支持的 field/op 组合 → 保守不触发，等引擎后续扩展
                        log.debug("Unsupported eligibility condition: field={} op={} value={} (gap={})",
                                field, op, value, def.getGapCode());
                        return false;
                    }
                }
                return true;
            }

            if (elig.has("requireFeatures")) {
                JsonNode reqFeatures = elig.path("requireFeatures");
                if (reqFeatures.isArray()) {
                    boolean anyMatch = false;
                    for (JsonNode fc : reqFeatures) {
                        if (activeFeatures.contains(fc.asText())) { anyMatch = true; break; }
                    }
                    if (!anyMatch) return false;
                }
            }

            if (elig.has("excludeFeatures")) {
                JsonNode excFeatures = elig.path("excludeFeatures");
                if (excFeatures.isArray()) {
                    for (JsonNode fc : excFeatures) {
                        if (activeFeatures.contains(fc.asText())) return false;
                    }
                }
            }

            if (elig.has("minLayer") && layerCode != null) {
                String minLayer = elig.path("minLayer").asText();
                if (layerCode.compareTo(minLayer) < 0) return false;
            }

            if (elig.has("ageMin") && profile.getBirthDate() != null) {
                int age = Period.between(profile.getBirthDate(), LocalDate.now()).getYears();
                if (age < elig.path("ageMin").asInt()) return false;
            }
            if (elig.has("ageMax") && profile.getBirthDate() != null) {
                int age = Period.between(profile.getBirthDate(), LocalDate.now()).getYears();
                if (age > elig.path("ageMax").asInt()) return false;
            }

            if (elig.has("gender") && profile.getGender() != null) {
                String reqGender = elig.path("gender").asText();
                if (!reqGender.equals(profile.getGender())) return false;
            }

            if (elig.has("diseaseCategoryMatch")) {
                String cat = def.getDiseaseCategory();
                if (cat != null && !cat.equals("GENERAL")) {
                    boolean hasDiseaseMatch = switch (cat) {
                        case "HTN" -> activeFeatures.contains("HTN_CONFIRMED_STRONG") || activeFeatures.contains("HTN_PRESENT");
                        case "DM" -> activeFeatures.contains("DM_CONFIRMED_STRONG") || activeFeatures.contains("DM_PRESENT");
                        case "CHD", "ASCVD" -> activeFeatures.contains("ASCVD_CONFIRMED") || activeFeatures.contains("CHD_PRESENT");
                        case "CKD" -> activeFeatures.contains("CKD_CONFIRMED") || activeFeatures.contains("CKD_PRESENT");
                        case "COPD" -> activeFeatures.contains("COPD_CONFIRMED_STRONG") || activeFeatures.contains("COPD_PRESENT");
                        case "HF" -> activeFeatures.contains("HF_CONFIRMED") || activeFeatures.contains("HF_PRESENT");
                        case "AF" -> activeFeatures.contains("AF_PRESENT");
                        case "COMBO" -> true;
                        default -> true;
                    };
                    if (!hasDiseaseMatch) return false;
                }
            }

            return true;
        } catch (Exception e) {
            log.warn("Failed to parse eligibility for {}: {}", def.getGapCode(), e.getMessage());
            // 解析失败保守不触发，避免 fall-through 导致全量误推送
            return false;
        }
    }

    /**
     * 把 seed eligibility_json array 里的 diagnosis value 映射到 CFE feature code。
     * 硬编码映射，芹芹 2026-04-17 业务确认版本：CHD 只代表 CHD 身份，不外推 ASCVD。
     * 未识别 value（含"胰岛素"）返回 null → 调用方保守不触发。
     */
    private String mapDiagnosisToFeature(String value) {
        if (value == null) return null;
        return switch (value) {
            case "HTN" -> "HTN_PRESENT";
            case "DM" -> "DM_PRESENT";
            case "CHD" -> "CHD_PRESENT";
            case "CKD" -> "CKD_PRESENT";
            case "COPD" -> "COPD_PRESENT";
            case "HF" -> "HF_PRESENT";
            case "AF" -> "AF_PRESENT";
            case "ASTHMA" -> "ASTHMA_PRESENT";
            case "CBVD" -> "CBVD_PRESENT";
            case "LIPID" -> "DYSLIPIDEMIA_CONFIRMED";
            default -> null;
        };
    }

    private CareGapInstance createInstance(String personaKey, HealthProfile profile, CareGapDef def) {
        CareGapInstance inst = new CareGapInstance();
        inst.setGapCode(def.getGapCode());
        inst.setGapName(def.getGapName());
        inst.setPersonaKey(personaKey);
        inst.setPatientName(profile.getName());
        inst.setDueDate(calculateDueDate(def));
        inst.setStatus("DUE");
        inst.setRiskLevel(mapTierToRisk(def.getGapTier()));
        inst.setAnchorDate(LocalDate.now());
        inst.setTeamName(profile.getTeamName());
        return inst;
    }

    /**
     * BUG-10 auto-close 第二步辅助：查 persona 最近 interval_days 内是否有该 gap 的
     * CLOSED 实例。有 → 返回最近一条（让 UI 显示"已完成"），无 → null（让调用方建新 DUE）。
     * interval_days 从 schedule_json 读，默认 90（和 calculateDueDate 一致）。
     */
    private CareGapInstance findRecentClosedInstance(String personaKey, CareGapDef def) {
        int intervalDays = parseIntervalDays(def.getScheduleJson());
        LocalDateTime cutoff = LocalDateTime.now().minusDays(intervalDays);
        return careGapPort.findInstancesByPersonaAndGapCodeAndStatus(personaKey, def.getGapCode(), "CLOSED")
                .stream()
                .filter(i -> i.getUpdatedAt() != null && i.getUpdatedAt().isAfter(cutoff))
                .max(Comparator.comparing(CareGapInstance::getUpdatedAt))
                .orElse(null);
    }

    private int parseIntervalDays(String schedJson) {
        if (schedJson == null || schedJson.isBlank()) return 90;
        try {
            JsonNode sched = objectMapper.readTree(schedJson);
            return sched.has("interval_days")
                    ? sched.path("interval_days").asInt(90)
                    : sched.path("intervalDays").asInt(90);
        } catch (Exception e) {
            return 90;
        }
    }

    private LocalDate calculateDueDate(CareGapDef def) {
        String schedJson = def.getScheduleJson();
        if (schedJson == null || schedJson.isBlank()) {
            return LocalDate.now().plusDays(90);
        }
        try {
            JsonNode sched = objectMapper.readTree(schedJson);
            // 2026-04-17 波 2 第二轮代码 BUG 修复：seed V25/V46/V47 里 schedule_json
            // 的字段名是 "interval_days"（下划线），代码原读 "intervalDays"（驼峰）永远
            // miss → 所有 gap due date 都是 now+90 天，季度/年度检查 cadence 失效。
            // 兼容两种命名（优先下划线，回退驼峰），避免未来 seed 风格变更再踩坑。
            int intervalDays = sched.has("interval_days")
                    ? sched.path("interval_days").asInt(90)
                    : sched.path("intervalDays").asInt(90);
            return LocalDate.now().plusDays(intervalDays);
        } catch (Exception e) {
            return LocalDate.now().plusDays(90);
        }
    }

    private String mapTierToRisk(String tier) {
        return switch (tier != null ? tier : "MONITOR") {
            case "CORE" -> "R4";
            case "IMPORTANT" -> "R3";
            case "MONITOR" -> "R2";
            case "QC_ONLY" -> "R1";
            default -> "R2";
        };
    }

    /**
     * BUG-10 auto-close 第一步（2026-04-17 波 3）：读 close_conditions_json 判定 gap 是否应自动关闭。
     *
     * 芹芹 2026-04-17 拍板：
     * - 支持 2 种 condition type：FORM_FIELD_PRESENT（查 followup_tasks.template_name + status=completed）、
     *   LAB_VALUE（查 lab_results 指标值 + op 比较阈值）
     * - 多条件默认 OR（任一满足即关），未来可扩展 AND（看 criteria.has("relation")==AND）
     * - 未识别 condition type 保守不关（fail-closed，符合 P5 + feedback #31）
     * - LAB_VALUE 只读 lab_results 表（统一检验结果入口，对齐 FHIR Observation 设计）
     */
    private boolean shouldAutoClose(CareGapInstance inst, CareGapDef def) {
        String closeJson = def.getCloseConditionsJson();
        if (closeJson == null || closeJson.isBlank()) return false;

        try {
            JsonNode root = objectMapper.readTree(closeJson);
            // 兼容两种 seed 格式（和 eligibility_json 同构的 schema 错位问题）：
            // - V25 老 seed 用 array 格式：[{type,field,...}, {type,field,...}]
            // - V46/V47/V128 新 seed 用 object 格式：{"conditions":[...], "relation":"AND"}
            JsonNode conditions;
            String relation;
            if (root.isArray()) {
                conditions = root;
                relation = "OR";  // array 格式无显式 relation，默认 OR
            } else {
                conditions = root.path("conditions");
                relation = root.path("relation").asText("OR").toUpperCase();
            }
            if (!conditions.isArray() || conditions.isEmpty()) return false;

            boolean isAnd = "AND".equals(relation);
            boolean anyTrue = false;
            boolean allTrue = true;
            for (JsonNode cond : conditions) {
                boolean met = evaluateCloseCondition(cond, inst);
                if (met) anyTrue = true;
                else allTrue = false;
                if (!isAnd && met) return true;  // OR 短路
                if (isAnd && !met) return false; // AND 短路
            }
            return isAnd ? allTrue : anyTrue;
        } catch (Exception e) {
            log.warn("[GAP] Failed to parse close_conditions for {}: {}", def.getGapCode(), e.getMessage());
            return false;  // fail-closed
        }
    }

    private boolean evaluateCloseCondition(JsonNode cond, CareGapInstance inst) {
        String type = cond.path("type").asText();
        return switch (type) {
            case "FORM_FIELD_PRESENT" -> evaluateFormFieldPresent(cond, inst);
            case "LAB_VALUE" -> evaluateLabValue(cond, inst);
            // LAB_PRESENT 是 V128 起的新口径；LAB_RESULT_EXISTS 是 V25/V44/V46/V47 旧口径，
            // 语义相同（最近 N 天有某检验存在）。V156 已把旧 seed 迁到 LAB_PRESENT，
            // 但保留 LAB_RESULT_EXISTS 兼容以防下游 replay/rollback 场景。
            case "LAB_PRESENT", "LAB_RESULT_EXISTS" -> evaluateLabPresent(cond, inst);
            // MANUAL_CLOSE：已走独立人工接口 closeCareGapInstance，auto-close 里 skip 是
            // 既定设计（见芹芹 2026-04-17 拍板）。显式 case 避免误报为 Unsupported。
            case "MANUAL_CLOSE" -> {
                log.debug("[GAP] MANUAL_CLOSE skipped by design (handled by manual API) for gap instance {}", inst.getId());
                yield false;
            }
            // 其余 type 为真 orphan（WORK_ORDER_DONE / DOC_UPLOADED / THRESHOLD_MET /
            // PDC_THRESHOLD_MET / MED_RECORD_EXISTS 等），需额外基础设施或业务决策。
            // 升 warn 让运维看得见，避免 debug 被默认 level 吞没。
            default -> {
                log.warn("[GAP] Unsupported close condition type '{}' for gap instance {} (gap={})",
                        type, inst.getId(), inst.getGapCode());
                yield false;
            }
        };
    }

    /**
     * LAB_PRESENT：最近 within_days 天内 lab_results 里该 metric 有任意 ACTIVE 值
     * （只查存在性，不比阈值）。用于"做了某检查就算完成"类 gap。
     *
     * 字段键兼容（2026-04-19 芹芹拍板 D 任务）：优先读 metric，回退 field。
     * V156 migration 已把旧 LAB_RESULT_EXISTS seed 统一到 LAB_PRESENT + metric，
     * 代码兼容是为 replay/rollback 或未迁移残留做兜底。
     */
    private boolean evaluateLabPresent(JsonNode cond, CareGapInstance inst) {
        String metric = cond.path("metric").asText();
        if (metric == null || metric.isBlank()) {
            metric = cond.path("field").asText();
        }
        int withinDays = cond.path("within_days").asInt(365);
        if (metric == null || metric.isBlank()) return false;
        LocalDateTime cutoff = LocalDateTime.now().minusDays(withinDays);
        return labResultRepository.existsByPersonKeyAndMetricCodeAndStatusAndMeasuredAtAfter(
                inst.getPersonaKey(), metric, "ACTIVE", cutoff);
    }

    /**
     * FORM_FIELD_PRESENT：最近 within_days 天内有 completed 的 followup_tasks，
     * 其 template_name 等于条件的 field 值。
     */
    private boolean evaluateFormFieldPresent(JsonNode cond, CareGapInstance inst) {
        String field = cond.path("field").asText();
        int withinDays = cond.path("within_days").asInt(365);
        if (field == null || field.isBlank()) return false;
        LocalDateTime cutoff = LocalDateTime.now().minusDays(withinDays);
        return followupTaskRepository.existsByPatientKeyAndTemplateNameAndStatusAndCreatedAtAfter(
                inst.getPersonaKey(), field, "completed", cutoff);
    }

    /**
     * LAB_VALUE：最近 within_days 天内 lab_results 里该 metric 的最新一条 ACTIVE 值满足 op+value。
     * metric_code 用内部简称（ldl/hba1c 等），与 seed 对齐；未来 LIS 接入时按 loinc_code 映射。
     */
    private boolean evaluateLabValue(JsonNode cond, CareGapInstance inst) {
        String metric = cond.path("metric").asText();
        String op = cond.path("op").asText(">=");
        double threshold = cond.path("value").asDouble();
        int withinDays = cond.path("within_days").asInt(365);
        if (metric == null || metric.isBlank()) return false;

        LocalDateTime cutoff = LocalDateTime.now().minusDays(withinDays);
        Optional<LabResult> latest = labResultRepository
                .findTopByPersonKeyAndMetricCodeAndStatusAndMeasuredAtAfterOrderByMeasuredAtDesc(
                        inst.getPersonaKey(), metric, "ACTIVE", cutoff);
        if (latest.isEmpty()) return false;

        double actual = latest.get().getResultValue().doubleValue();
        return switch (op) {
            case ">=" -> actual >= threshold;
            case ">" -> actual > threshold;
            case "<" -> actual < threshold;
            case "<=" -> actual <= threshold;
            case "==" -> actual == threshold;
            default -> false;
        };
    }

    private Map<String, Object> toGapMap(CareGapDef def, CareGapInstance inst) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("gapCode", def.getGapCode());
        map.put("gapName", def.getGapName());
        map.put("gapTier", def.getGapTier());
        map.put("status", inst.getStatus());
        map.put("dueDate", inst.getDueDate() != null ? inst.getDueDate().toString() : null);
        map.put("instanceId", inst.getId());
        return map;
    }
}
