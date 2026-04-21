package com.hgi.healtharchive.domain.medical;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class MedicalAnalysisService {

    @Value("${anthropic.api-key:}")
    private String apiKey;

    @Value("${anthropic.base-url:https://api.anthropic.com}")
    private String baseUrl;

    private static final String CLAUDE_MODEL = "claude-sonnet-4-6";
    private static final String ANTHROPIC_VERSION = "2023-06-01";
    private static final int MAX_TEXT_CHARS = 8000;

    private final ObjectMapper objectMapper;
    private RestClient restClient;

    @PostConstruct
    void init() {
        restClient = RestClient.create(baseUrl);
    }

    // ── Main entry point ──────────────────────────────────────────────────────

    public AnalysisResult analyze(MultipartFile file) throws IOException {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException(
                "Anthropic API key not configured. " +
                "Set ANTHROPIC_API_KEY environment variable or anthropic.api-key in application-dev.yml"
            );
        }

        List<Map<String, Object>> messageContent = buildMessageContent(file);
        String rawResponse = callClaude(messageContent);
        return parseResult(rawResponse);
    }

    // ── Build the Claude message payload ─────────────────────────────────────

    private List<Map<String, Object>> buildMessageContent(MultipartFile file) throws IOException {
        String contentType = Optional.ofNullable(file.getContentType()).orElse("").toLowerCase();
        String filename    = Optional.ofNullable(file.getOriginalFilename()).orElse("").toLowerCase();
        boolean isPdf      = contentType.contains("pdf") || filename.endsWith(".pdf");

        if (isPdf) {
            String text = extractPdfText(file);
            return List.of(Map.of("type", "text", "text", buildTextPrompt(text)));
        } else {
            // Image-based report (CT, ECG, X-ray photo, etc.)
            String base64    = Base64.getEncoder().encodeToString(file.getBytes());
            String mediaType = resolveImageMediaType(contentType, filename);
            Map<String, Object> imageSource = new LinkedHashMap<>();
            imageSource.put("type", "base64");
            imageSource.put("media_type", mediaType);
            imageSource.put("data", base64);
            return List.of(
                Map.of("type", "image", "source", imageSource),
                Map.of("type", "text",  "text",   buildImagePrompt())
            );
        }
    }

    private String extractPdfText(MultipartFile file) throws IOException {
        try (PDDocument doc = Loader.loadPDF(file.getBytes())) {
            PDFTextStripper stripper = new PDFTextStripper();
            String text = stripper.getText(doc);
            // Truncate to avoid token overrun
            return text.length() > MAX_TEXT_CHARS ? text.substring(0, MAX_TEXT_CHARS) + "…（已截断）" : text;
        }
    }

    private String resolveImageMediaType(String contentType, String filename) {
        if (contentType.contains("png")  || filename.endsWith(".png"))  return "image/png";
        if (contentType.contains("gif")  || filename.endsWith(".gif"))  return "image/gif";
        if (contentType.contains("webp") || filename.endsWith(".webp")) return "image/webp";
        return "image/jpeg";  // fallback
    }

    // ── Claude API call ───────────────────────────────────────────────────────

    private String callClaude(List<Map<String, Object>> messageContent) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", CLAUDE_MODEL);
        body.put("max_tokens", 1024);
        body.put("messages", List.of(Map.of("role", "user", "content", messageContent)));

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
            return root.path("content").get(0).path("text").asText();
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse Anthropic API response: " + e.getMessage());
        }
    }

    // ── Parse Claude's JSON response ──────────────────────────────────────────

    private AnalysisResult parseResult(String text) {
        // Claude might wrap the JSON with markdown fences or intro text — extract the JSON block
        int start = text.indexOf('{');
        int end   = text.lastIndexOf('}');
        if (start == -1 || end <= start) {
            log.warn("Claude returned non-JSON response: {}", text);
            throw new RuntimeException("AI返回了非预期格式的数据，请重试");
        }
        String json = text.substring(start, end + 1);
        try {
            return objectMapper.readValue(json, AnalysisResult.class);
        } catch (Exception e) {
            log.warn("JSON parse error: {} | raw: {}", e.getMessage(), json);
            throw new RuntimeException("AI响应解析失败，请重试");
        }
    }

    // ── Prompts ───────────────────────────────────────────────────────────────

    private String buildTextPrompt(String reportText) {
        return """
                你是专业的医疗AI助手，请分析以下医疗报告并以JSON格式回复。

                要求：
                1. 提取3-5条关键发现（findings），用中文表达，语言专业简洁
                2. 评估严重程度（severity）：
                   - "high"：需要立即就医（疑似心脏病、肿瘤、急性病变、ST段异常等）
                   - "medium"：需要尽快就诊，建议一周内（明显异常但非急症）
                   - "low"：常规随访即可（轻微偏差，建议生活方式改善）
                3. 推荐就诊科室（recommendedDept），中文，如"呼吸科"
                4. 一句话总结（summary），中文，50字以内

                只返回JSON，不要任何其他文字或markdown：
                {"findings":["...","..."],"severity":"low","recommendedDept":"...","summary":"..."}

                以下是医疗报告内容：
                """ + reportText;
    }

    private String buildImagePrompt() {
        return """
                你是专业的医疗AI助手，请分析这张医疗影像或报告图片，并以JSON格式回复。

                要求：
                1. 提取3-5条关键发现（findings），用中文表达，语言专业简洁
                2. 评估严重程度（severity）：
                   - "high"：需要立即就医（如疑似心脏病、肿瘤、急性病变等）
                   - "medium"：需要尽快就诊（明显异常但非急症）
                   - "low"：常规随访即可
                3. 推荐就诊科室（recommendedDept），中文，如"心内科"
                4. 一句话总结（summary），中文，50字以内

                只返回JSON，不要任何其他文字或markdown：
                {"findings":["...","..."],"severity":"low","recommendedDept":"...","summary":"..."}
                """;
    }
}
