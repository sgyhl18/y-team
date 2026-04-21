package com.hgi.healtharchive.domain.medical;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequestMapping("/medical")
@RequiredArgsConstructor
public class MedicalChatController {

    private final MedicalChatService chatService;

    /**
     * POST /api/v1/medical/chat
     * Accepts a natural-language message, calls Claude Tool Use, returns a structured reply.
     */
    @PostMapping("/chat")
    public ResponseEntity<ApiResponse<MedicalChatResponse>> chat(@RequestBody MedicalChatRequest req) {
        if (req.message() == null || req.message().isBlank()) {
            return ResponseEntity.badRequest().body(ApiResponse.error(400, "消息不能为空"));
        }

        log.info("Medical chat: persona={}, message={}", req.personaKey(),
                req.message().length() > 50 ? req.message().substring(0, 50) + "…" : req.message());

        try {
            MedicalChatResponse response = chatService.chat(req);
            return ResponseEntity.ok(ApiResponse.ok(response));
        } catch (IllegalStateException e) {
            log.warn("Anthropic API key not set: {}", e.getMessage());
            return ResponseEntity.status(503).body(ApiResponse.error(503, "AI服务未配置，请联系管理员设置API密钥"));
        } catch (Exception e) {
            log.error("Medical chat failed: {}", e.getMessage(), e);
            return ResponseEntity.status(500).body(ApiResponse.error(500, "对话失败：" + e.getMessage()));
        }
    }
}
