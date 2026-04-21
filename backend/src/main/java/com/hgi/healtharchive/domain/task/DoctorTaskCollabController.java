package com.hgi.healtharchive.domain.task;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/doctor/tasks")
@RequiredArgsConstructor
public class DoctorTaskCollabController {

    private final TaskActivityService taskActivityService;
    private final TaskDisplayService taskDisplayService;

    @PostMapping("/{taskId}/activities")
    public ApiResponse<TaskActivityLog> addActivity(@PathVariable Long taskId,
                                                    @RequestBody Map<String, Object> body,
                                                    Authentication auth) {
        String userKey = userKey(auth);
        return ApiResponse.ok(taskActivityService.addActivity(
                taskId,
                userKey,
                String.valueOf(body.getOrDefault("userName", userKey)),
                String.valueOf(body.getOrDefault("userRole", "doctor")),
                (String) body.get("actionType"),
                (String) body.get("note"),
                body.get("mentionUsers"),
                body.get("attachmentUrls")));
    }

    @GetMapping("/{taskId}/activities")
    public ApiResponse<List<TaskActivityLog>> getActivities(@PathVariable Long taskId) {
        return ApiResponse.ok(taskActivityService.getActivities(taskId));
    }

    @GetMapping("/{taskId}/display-data")
    public ApiResponse<Map<String, Object>> getDisplayData(@PathVariable Long taskId) {
        return ApiResponse.ok(taskDisplayService.loadDisplayData(taskId));
    }

    private String userKey(Authentication auth) {
        if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
            Object key = details.get("userKey");
            if (key instanceof String userKey && !userKey.isBlank()) {
                return userKey;
            }
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unable to resolve doctor key from auth context");
    }
}

