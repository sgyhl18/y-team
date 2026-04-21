package com.hgi.healtharchive.domain.crossend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Claude Messages API implementation of NarrativeClient.
 * Calls POST /v1/messages to generate natural Chinese health narratives.
 * Falls back to TemplateNarrativeClient via ContextualSummaryService's try/catch.
 */
@Component
@Slf4j
@RequiredArgsConstructor
public class ClaudeNarrativeClient implements NarrativeClient {

    @Value("${anthropic.api-key:}")
    private String apiKey;

    @Value("${anthropic.base-url:https://api.anthropic.com}")
    private String baseUrl;

    private static final String CLAUDE_MODEL = "claude-sonnet-4-6";
    private static final String ANTHROPIC_VERSION = "2023-06-01";
    private static final int MAX_TOKENS = 256;

    private static final String SYSTEM_PROMPT = """
            你是一位专业的家庭健康管理助手。根据提供的健康监测数据，为用户生成1-2句简短的中文健康摘要。
            要求：
            - 语气亲切但专业，像家庭医生对患者说话
            - 只基于提供的数据总结，不编造未提供的信息
            - 如果有待关注事项，优先提醒最重要的
            - 如果有即将到来的安排，简要提及
            - 如果趋势偏高，语气关切但不制造恐慌
            - 输出纯文本，不要JSON、markdown或任何格式标记
            - 不超过80个汉字""";

    private final ObjectMapper objectMapper;
    private RestClient restClient;

    @PostConstruct
    void init() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10_000);
        factory.setReadTimeout(30_000);
        restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }

    @Override
    public String generateNarrative(NarrativeInput input) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("Anthropic API key not configured");
        }

        String userMessage = buildUserMessage(input);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", CLAUDE_MODEL);
        body.put("max_tokens", MAX_TOKENS);
        body.put("system", SYSTEM_PROMPT);
        body.put("messages", List.of(Map.of("role", "user", "content", userMessage)));

        log.debug("[ClaudeNarrative] calling API for {}", input.personaName());

        String responseJson = restClient.post()
                .uri("/v1/messages")
                .header("x-api-key", apiKey)
                .header("anthropic-version", ANTHROPIC_VERSION)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);

        try {
            JsonNode root = objectMapper.readTree(responseJson);
            String text = root.path("content").get(0).path("text").asText().trim();
            log.debug("[ClaudeNarrative] response for {}: {}", input.personaName(), text);
            return text;
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse Claude narrative response: " + e.getMessage());
        }
    }

    private String buildUserMessage(NarrativeInput input) {
        var sb = new StringBuilder();
        sb.append("患者姓名：").append(input.personaName()).append("\n");

        if (!input.missedItems().isEmpty()) {
            sb.append("\n待关注事项（").append(input.missedItems().size()).append("项）：\n");
            for (var item : input.missedItems()) {
                sb.append("- ").append(item.getTitle()).append("\n");
            }
        }

        if (!input.upcomingItems().isEmpty()) {
            sb.append("\n近期安排（").append(input.upcomingItems().size()).append("项）：\n");
            for (var item : input.upcomingItems()) {
                sb.append("- ").append(item.getTitle()).append("（").append(item.getDateLabel()).append("）\n");
            }
        }

        if (!input.trends().isEmpty()) {
            sb.append("\n健康趋势：\n");
            for (var trend : input.trends()) {
                sb.append("- ").append(trend.getLabel()).append("：").append(trend.getValue()).append("\n");
            }
        }

        if (input.missedItems().isEmpty() && input.upcomingItems().isEmpty() && input.trends().isEmpty()) {
            sb.append("\n该用户近期无异常记录，健康状况良好。\n");
        }

        return sb.toString();
    }
}
