package com.hgi.healtharchive.domain.medical;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class MedicalChatService {

    @Value("${anthropic.api-key:}")
    private String apiKey;

    @Value("${anthropic.base-url:https://api.anthropic.com}")
    private String baseUrl;

    private static final String CLAUDE_MODEL        = "claude-sonnet-4-6";
    private static final String ANTHROPIC_VERSION   = "2023-06-01";
    private static final int    MAX_TURNS           = 5;

    private final ObjectMapper                  objectMapper;
    private final HgiScoreRepository            hgiScoreRepository;
    private final VitalMeasurementRepository    vitalMeasurementRepository;
    private final MedicalVisitRecordRepository  medicalVisitRecordRepository;
    private final ProfileTaskRepository         profileTaskRepository;

    private RestClient restClient;

    @PostConstruct
    void init() {
        restClient = RestClient.create(baseUrl);
    }

    // ── Entry point ──────────────────────────────────────────────────────────

    public MedicalChatResponse chat(MedicalChatRequest req) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException(
                "Anthropic API key not configured. " +
                "Set ANTHROPIC_API_KEY or anthropic.api-key in application-dev.yml");
        }

        // These single-element arrays let lambdas/switches mutate captured state
        String[] navigatePage  = {null};
        String[] navigateTab   = {null};
        String[] switchPersona = {null};

        String systemPrompt = buildSystemPrompt(req.personaKey());

        List<Map<String, Object>> messages = new ArrayList<>();
        messages.add(Map.of("role", "user", "content", req.message()));

        String finalReply = "我暂时没有理解您的意思，可以换个方式描述吗？";

        for (int turn = 0; turn < MAX_TURNS; turn++) {
            Map<String, Object> body     = buildRequestBody(systemPrompt, messages);
            JsonNode            response = callClaude(body);

            String    stopReason   = response.path("stop_reason").asText();
            JsonNode  contentArr   = response.path("content");

            List<Object>              assistantContent = new ArrayList<>();
            String                    textReply        = null;
            List<Map<String, Object>> toolUses         = new ArrayList<>();

            for (JsonNode block : contentArr) {
                String type = block.path("type").asText();
                if ("text".equals(type)) {
                    textReply = block.path("text").asText();
                    Map<String, Object> textBlock = new LinkedHashMap<>();
                    textBlock.put("type", "text");
                    textBlock.put("text", textReply);
                    assistantContent.add(textBlock);

                } else if ("tool_use".equals(type)) {
                    Map<String, Object> toolBlock = new LinkedHashMap<>();
                    toolBlock.put("type",  "tool_use");
                    toolBlock.put("id",    block.path("id").asText());
                    toolBlock.put("name",  block.path("name").asText());
                    try {
                        @SuppressWarnings("unchecked")
                        Map<String, Object> inputMap = objectMapper.convertValue(block.path("input"), Map.class);
                        toolBlock.put("input", inputMap);
                    } catch (Exception e) {
                        toolBlock.put("input", new HashMap<>());
                    }
                    assistantContent.add(toolBlock);

                    Map<String, Object> toolUse = new HashMap<>();
                    toolUse.put("id",    block.path("id").asText());
                    toolUse.put("name",  block.path("name").asText());
                    toolUse.put("input", block.path("input"));   // keep as JsonNode for easy parsing
                    toolUses.add(toolUse);
                }
            }

            messages.add(Map.of("role", "assistant", "content", assistantContent));

            if ("end_turn".equals(stopReason) || toolUses.isEmpty()) {
                if (textReply != null && !textReply.isBlank()) {
                    finalReply = textReply;
                }
                break;
            }

            // Execute tools and collect results for next turn
            List<Map<String, Object>> toolResults = new ArrayList<>();
            for (Map<String, Object> toolUse : toolUses) {
                String   toolId     = (String)   toolUse.get("id");
                String   toolName   = (String)   toolUse.get("name");
                JsonNode toolInput  = (JsonNode) toolUse.get("input");

                String result = executeTool(toolName, toolInput, navigatePage, navigateTab, switchPersona, req.personaKey());
                log.debug("Tool [{}] result: {}", toolName, result);

                Map<String, Object> resultBlock = new LinkedHashMap<>();
                resultBlock.put("type",        "tool_result");
                resultBlock.put("tool_use_id", toolId);
                resultBlock.put("content",     result);
                toolResults.add(resultBlock);
            }

            messages.add(Map.of("role", "user", "content", toolResults));
        }

        return new MedicalChatResponse(finalReply, navigatePage[0], navigateTab[0], switchPersona[0]);
    }

    // ── Tool execution ───────────────────────────────────────────────────────

    private String executeTool(
            String   name,
            JsonNode input,
            String[] navigatePage,
            String[] navigateTab,
            String[] switchPersona,
            String   defaultPersona) {
        try {
            return switch (name) {

                case "get_health_score" -> {
                    String key = input.path("persona_key").asText(defaultPersona);
                    Optional<HgiScore> opt = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(key);
                    if (opt.isEmpty()) yield "该用户暂无健康评分数据";
                    HgiScore s = opt.get();
                    int medAdherence = s.getDimMedicationAdherence() != null ? s.getDimMedicationAdherence() : 0;
                    yield String.format(
                        "健康分(H):%d, 保障分(P):%d, 综合评分:%d(%s), 用药依从性维度:%d/100, 风险等级:%s, 风险描述:%s",
                        s.getHScore(), s.getPScore(), s.getTotalScore(), s.getScoreLabel(),
                        medAdherence, s.getRiskLevel(), s.getRiskDesc());
                }

                case "get_vital_records" -> {
                    String key       = input.path("persona_key").asText(defaultPersona);
                    String vitalType = input.path("vital_type").asText("blood_pressure");
                    int    limit     = input.path("limit").asInt(5);
                    List<VitalMeasurement> records =
                        vitalMeasurementRepository.findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(key, vitalType);
                    if (records.isEmpty()) yield "没有找到 " + vitalType + " 的记录";
                    yield records.stream().limit(limit).map(r -> {
                        String val = r.getValue2() != null
                            ? r.getValue1() + "/" + r.getValue2() + " " + r.getUnit()
                            : r.getValue1() + " " + r.getUnit();
                        return r.getMeasuredAt().toLocalDate() + ": " + val + " (" + r.getSource() + ")";
                    }).collect(Collectors.joining("\n"));
                }

                case "get_medical_records" -> {
                    String key   = input.path("persona_key").asText(defaultPersona);
                    int    limit = input.path("limit").asInt(5);
                    List<MedicalVisitRecord> records =
                        medicalVisitRecordRepository.findByPersonaKeyOrderByVisitDateDesc(key);
                    if (records.isEmpty()) yield "没有找到就诊记录";
                    yield records.stream().limit(limit).map(r ->
                        r.getVisitDate() + " | " + r.getHospitalName() + " " + r.getDepartment() +
                        " | 诊断: " + r.getDiagnosis() + " | 费用: " + r.getTotalCost() + "元"
                    ).collect(Collectors.joining("\n"));
                }

                case "get_followup_tasks" -> {
                    String key = input.path("persona_key").asText(defaultPersona);
                    List<ProfileTask> tasks =
                        profileTaskRepository.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(key);
                    if (tasks.isEmpty()) yield "当前没有未完成的健康管理任务";
                    yield tasks.stream().limit(5).map(t ->
                        "[" + t.getPriority() + "] " + t.getTitle() + ": " + t.getDescription()
                    ).collect(Collectors.joining("\n"));
                }

                case "navigate_app" -> {
                    String destination     = input.path("destination").asText();
                    String destinationType = input.path("destination_type").asText("page");
                    String persona         = input.path("switch_persona").asText(null);
                    if (persona != null && !persona.isBlank()) {
                        switchPersona[0] = persona;
                    }
                    if ("tab".equals(destinationType)) {
                        navigateTab[0]  = destination;
                    } else {
                        navigatePage[0] = destination;
                    }
                    yield "已准备导航到: " + destination;
                }

                default -> "未知工具: " + name;
            };
        } catch (Exception e) {
            log.error("Tool execution error [{}]: {}", name, e.getMessage());
            return "工具执行失败: " + e.getMessage();
        }
    }

    // ── Claude API ───────────────────────────────────────────────────────────

    private Map<String, Object> buildRequestBody(String systemPrompt, List<Map<String, Object>> messages) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model",      CLAUDE_MODEL);
        body.put("max_tokens", 1024);
        body.put("system",     systemPrompt);
        body.put("tools",      buildTools());
        body.put("messages",   messages);
        return body;
    }

    private JsonNode callClaude(Map<String, Object> body) {
        String responseJson = restClient.post()
            .uri("/v1/messages")
            .header("x-api-key",          apiKey)
            .header("anthropic-version",  ANTHROPIC_VERSION)
            .contentType(MediaType.APPLICATION_JSON)
            .body(body)
            .retrieve()
            .body(String.class);
        try {
            return objectMapper.readTree(responseJson);
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse Anthropic API response: " + e.getMessage());
        }
    }

    // ── System prompt ────────────────────────────────────────────────────────

    private String buildSystemPrompt(String personaKey) {
        return """
                你是 GRYBY 健康助手，一个专业的健康保障 AI 助手，帮助用户管理健康数据和保障权益。

                当前登录用户的 persona_key: %s

                家庭成员对应关系（用户提到以下称呼时，使用对应 persona_key 查询）：
                - 爸爸/父亲/老爸/李大爷/大爷 → li_father
                - 妈妈/母亲/老妈/王大妈/大妈 → li_mother
                - 老婆/媳妇/妻子/张女士/太太 → li_wife
                - 孩子/小孩/儿子/女儿/宝宝   → li_child
                - 自己/本人/李先生           → li_main

                可导航的页面（navigate_app 工具的 destination 参数）：
                【子页面 page 类型】
                  appointment(预约挂号), online-rx(线上续方), family-doctor(家庭医生),
                  blood-pressure(血压记录), blood-glucose(血糖记录), steps-detail(步数详情),
                  manual-entry(手动录入), rights-center(权益中心), my-policies(我的保单),
                  annual-bill(年度账单), venue-map(运动场馆), pharmacy-map(附近药店),
                  ltc-apply(长护险申请), chronic-benefit(门慢特权益), share-card(健康分享卡),
                  followup-task(随访任务), care-confirm(服务确认), homevisit-confirm(家访确认),
                  inbody(体测记录), self-test(健康自测), product-recommendation(保险推荐),
                  medical-policy(医保政策)
                【主标签页 tab 类型】
                  health(健康评估与管理), guarantee(保障分析), records(健康档案), overview(首页)

                工作原则：
                1. 理解用户意图，需要数据时调用对应工具获取真实数据，不要编造
                2. 用友好、专业的中文回复，回复简洁（200字以内）
                3. 用户提到家庭成员时，使用对应 persona_key 查询，navigate_app 时传入 switch_persona
                4. 涉及导航时，先完成必要的数据查询，再调用 navigate_app
                5. 报告上传相关问题，告知用户点击 📎 图标上传文件
                """.formatted(personaKey);
    }

    // ── Tool definitions ─────────────────────────────────────────────────────

    private List<Map<String, Object>> buildTools() {
        return List.of(
            buildTool("get_health_score",
                "查询指定用户的健康综合评分，包含健康分(H)、保障分(P)、综合评分、用药依从性和风险描述",
                buildSchema(true,
                    "persona_key", strProp("用户标识，如 li_main, li_father, li_mother, li_wife, li_child"))),

            buildTool("get_vital_records",
                "查询指定用户的生命体征历史记录。vital_type 可选: blood_pressure(血压), blood_glucose(血糖), steps(步数), weight(体重)",
                buildSchema(true,
                    "persona_key", strProp("用户标识"),
                    "vital_type",  strProp("指标类型: blood_pressure | blood_glucose | steps | weight"),
                    "limit?",      intProp("返回条数，默认5"))),

            buildTool("get_medical_records",
                "查询指定用户近期的就诊记录，包含医院、科室、诊断、费用信息",
                buildSchema(true,
                    "persona_key", strProp("用户标识"),
                    "limit?",      intProp("返回条数，默认5"))),

            buildTool("get_followup_tasks",
                "查询指定用户当前未完成的健康管理任务，包括按时服药、定期复查、随访问卷等任务",
                buildSchema(true,
                    "persona_key", strProp("用户标识"))),

            buildTool("navigate_app",
                "导航到应用的特定页面或切换用户视角。用户明确要求查看某功能页面时调用。",
                buildSchema(true,
                    "destination",       strProp("目标页面标识符，见系统提示中的列表"),
                    "destination_type",  enumProp("page=子页面, tab=主标签页", "page", "tab"),
                    "switch_persona?",   strProp("需要切换的家庭成员 persona_key（不需要切换时省略）")))
        );
    }

    // ── Schema helpers ───────────────────────────────────────────────────────

    private Map<String, Object> buildTool(String name, String desc, Map<String, Object> schema) {
        Map<String, Object> t = new LinkedHashMap<>();
        t.put("name",         name);
        t.put("description",  desc);
        t.put("input_schema", schema);
        return t;
    }

    @SafeVarargs
    private Map<String, Object> buildSchema(boolean hasRequired, Object... keyValuePairs) {
        Map<String, Object> properties = new LinkedHashMap<>();
        List<String>        required   = new ArrayList<>();
        // Required props are all except those whose key starts with optional marker
        // Convention: keys NOT ending in "?" are required
        for (int i = 0; i < keyValuePairs.length; i += 2) {
            String key  = (String) keyValuePairs[i];
            Object prop = keyValuePairs[i + 1];
            boolean optional = key.endsWith("?");
            String realKey = optional ? key.substring(0, key.length() - 1) : key;
            properties.put(realKey, prop);
            if (hasRequired && !optional) required.add(realKey);
        }
        Map<String, Object> schema = new LinkedHashMap<>();
        schema.put("type",       "object");
        schema.put("properties", properties);
        if (!required.isEmpty()) schema.put("required", required);
        return schema;
    }

    private Map<String, Object> strProp(String desc) {
        return Map.of("type", "string", "description", desc);
    }

    private Map<String, Object> intProp(String desc) {
        return Map.of("type", "integer", "description", desc);
    }

    private Map<String, Object> enumProp(String desc, String... values) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("type",        "string");
        p.put("description", desc);
        p.put("enum",        List.of(values));
        return p;
    }
}
