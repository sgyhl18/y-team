package com.hgi.healtharchive.domain.health;

import com.hgi.healtharchive.domain.benefit.BenefitService;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTask;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTaskRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

@Slf4j
@RestController
@RequestMapping("/health/{personaKey}/tasks")
@RequiredArgsConstructor
public class TaskCompletionController {

    private final TaskCompletionFacade facade;

    /**
     * POST /health/{personaKey}/tasks/{taskId}/complete
     * BF-05 enhanced: supports both PathwayHealthTask (legacy) and ProfileTask (V51+)
     */
    @PostMapping("/{taskId}/complete")
    public ResponseEntity<TaskCompletionResult> completeTask(
            @PathVariable String personaKey,
            @PathVariable Long taskId) {
        return facade.completeTask(personaKey, taskId);
    }
}
