package com.hgi.healtharchive.domain.orchestration.pathway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.pathway.PathwayDef;
import com.hgi.healtharchive.domain.pathway.PathwayDefRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * 启动时扫描所有 pathway_def 的 entry_criteria_json，对照 v1.0 标签字典做校验：
 *
 *   - 引用了不在 {@link TagDictionary#KNOWN_CFE_FEATURES} 的 CFE → WARN
 *   - 引用了不在 {@link TagDictionary#KNOWN_STRAT_TAGS} 的 canonical tag → WARN
 *     （legacy alias 在 {@link TagDictionary#LEGACY_ALIAS} 里的放行，仅提示迁移建议）
 *   - 引用了不在 {@link TagDictionary#KNOWN_LAYERS} 的 layer → WARN
 *   - schema 顶层/子层 key 不在 {@link TagDictionary#KNOWN_SCHEMA_KEYS} → WARN
 *
 * 校验不会阻塞启动，仅输出 WARN 日志，给运维/QA 一个"seed 已偏离 v1.0 字典"信号。
 *
 * 实施依据：芹芹 2026-04-19 拍板 v1.0 §9.3 Dictionary 校验。
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class PathwayDictionaryValidator {

    private final PathwayDefRepository pathwayDefRepository;
    private final ObjectMapper objectMapper;

    @EventListener(ApplicationReadyEvent.class)
    public void validateOnStartup() {
        List<PathwayDef> defs = pathwayDefRepository.findAll();
        if (defs.isEmpty()) {
            log.info("[DICT] No pathway_def rows; skipping dictionary validation");
            return;
        }

        log.info("[DICT] Running pathway_def dictionary validation against v1.0 dictionary ({} defs, dict={})",
                defs.size(), TagDictionary.VERSION);

        int warnCount = 0;
        int legacyAliasCount = 0;
        for (PathwayDef def : defs) {
            ValidationContext ctx = new ValidationContext(def.getPathwayCode());
            validateJson(def.getEntryCriteriaJson(), "entry_criteria_json", ctx);
            validateJson(def.getExitCriteriaJson(), "exit_criteria_json", ctx);
            warnCount += ctx.totalWarns();
            legacyAliasCount += ctx.legacyAliasRefs.size();
            ctx.flush();
        }

        if (warnCount == 0 && legacyAliasCount == 0) {
            log.info("[DICT] Validation PASS: all pathway_def references are canonical and in dictionary");
        } else {
            log.warn("[DICT] Validation completed with {} warnings; {} legacy-alias references need migration (details above)",
                    warnCount, legacyAliasCount);
        }
    }

    private void validateJson(String json, String sourceField, ValidationContext ctx) {
        if (json == null || json.isBlank()) return;
        try {
            JsonNode root = objectMapper.readTree(json);
            walkNode(root, sourceField, ctx);
        } catch (Exception e) {
            ctx.addWarn("parse_failed", sourceField + " JSON parse failed: " + e.getMessage());
        }
    }

    private void walkNode(JsonNode node, String sourceField, ValidationContext ctx) {
        if (node == null || !node.isObject()) {
            if (node != null && node.isArray()) {
                for (JsonNode child : node) walkNode(child, sourceField, ctx);
            }
            return;
        }

        Iterator<String> keys = node.fieldNames();
        while (keys.hasNext()) {
            String key = keys.next();
            JsonNode child = node.get(key);

            if (!TagDictionary.KNOWN_SCHEMA_KEYS.contains(key)) {
                ctx.addWarn("unknown_schema_key",
                        sourceField + " uses unknown schema key '" + key + "'");
                continue;
            }

            switch (key) {
                case "requires", "requires_cfe", "requires_any_cfe", "requires_all_cfe" ->
                        validateStringList(child, sourceField, ctx, "CFE", TagDictionary.KNOWN_CFE_FEATURES, null);
                case "requires_strat_tag", "requires_any_strat_tag", "requires_all_strat_tag" ->
                        validateStringList(child, sourceField, ctx, "strat_tag",
                                TagDictionary.KNOWN_STRAT_TAGS, TagDictionary.LEGACY_ALIAS);
                case "requires_layer", "entryLayers" ->
                        validateStringList(child, sourceField, ctx, "layer", TagDictionary.KNOWN_LAYERS, null);
                case "any_of", "all_of" -> {
                    if (child.isArray()) for (JsonNode c : child) walkNode(c, sourceField, ctx);
                }
                case "not" -> walkNode(child, sourceField, ctx);
                default -> { /* 已在顶 whitelist 检查 */ }
            }
        }
    }

    private void validateStringList(JsonNode list, String sourceField, ValidationContext ctx,
                                    String category, Set<String> known,
                                    Map<String, String> legacyAliasMap) {
        if (list == null || !list.isArray()) return;
        for (JsonNode v : list) {
            String val = v.asText();
            if (val == null || val.isBlank()) continue;
            if (known.contains(val)) continue;
            if (legacyAliasMap != null && legacyAliasMap.containsKey(val)) {
                ctx.addLegacyAlias(val, legacyAliasMap.get(val));
                continue;
            }
            ctx.addWarn("unknown_" + category,
                    sourceField + " references unknown " + category + " '" + val + "'");
        }
    }

    /** 归集每个 pathway 的 warn + legacy alias 引用，统一 flush 日志（避免刷屏） */
    private static class ValidationContext {
        final String pathwayCode;
        final List<String> warns = new ArrayList<>();
        final Map<String, String> legacyAliasRefs = new LinkedHashMap<>();

        ValidationContext(String pathwayCode) { this.pathwayCode = pathwayCode; }

        void addWarn(String category, String message) { warns.add("[" + category + "] " + message); }
        void addLegacyAlias(String alias, String canonical) {
            legacyAliasRefs.putIfAbsent(alias, canonical);
        }
        int totalWarns() { return warns.size(); }

        void flush() {
            for (String w : warns) {
                log.warn("[DICT] {} — {}", pathwayCode, w);
            }
            if (!legacyAliasRefs.isEmpty()) {
                StringBuilder sb = new StringBuilder();
                legacyAliasRefs.forEach((k, v) -> sb.append(k).append("→").append(v).append(", "));
                if (sb.length() > 2) sb.setLength(sb.length() - 2);
                log.warn("[DICT] {} — uses legacy aliases, suggest migrate seed to canonical: {}",
                        pathwayCode, sb);
            }
        }

        private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(PathwayDictionaryValidator.class);
    }
}
