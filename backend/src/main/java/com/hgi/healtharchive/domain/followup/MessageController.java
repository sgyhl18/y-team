package com.hgi.healtharchive.domain.followup;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/messages")
@RequiredArgsConstructor
public class MessageController {

    private final MessageService messageService;

    @GetMapping("/{conversationKey}")
    public ApiResponse<List<Map<String, Object>>> getConversation(@PathVariable String conversationKey) {
        return ApiResponse.ok(messageService.getConversation(conversationKey));
    }

    @PostMapping("/{conversationKey}")
    public ApiResponse<Map<String, Object>> sendMessage(
            @PathVariable String conversationKey,
            @RequestBody Map<String, String> body) {
        return ApiResponse.ok(messageService.sendMessage(
                conversationKey,
                body.get("senderType"),
                body.get("senderKey"),
                body.get("receiverKey"),
                body.get("content"),
                body.getOrDefault("messageType", "TEXT")
        ));
    }

    @PatchMapping("/{conversationKey}/read")
    public ApiResponse<Void> markRead(@PathVariable String conversationKey,
                                      @RequestParam String readerKey) {
        messageService.markRead(conversationKey, readerKey);
        return ApiResponse.ok(null);
    }
}
