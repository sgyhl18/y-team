package com.hgi.healtharchive.domain.task;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.health.TaskCompletionResult;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/tasks")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;

    @PostMapping("/{key}/{taskId}/complete")
    public ApiResponse<TaskCompletionResult> complete(@PathVariable String key, @PathVariable Long taskId) {
        return ApiResponse.ok(taskService.completeTask(key, taskId));
    }
}
