package com.hgi.healtharchive.domain.task;

import com.hgi.healtharchive.domain.health.TaskCompletionFacade;
import com.hgi.healtharchive.domain.health.TaskCompletionResult;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final ProfileTaskRepository taskRepository;
    private final TaskCompletionFacade taskCompletionFacade;

    public TaskCompletionResult completeTask(String personaKey, Long taskId) {
        ProfileTask task = taskRepository.findById(taskId)
            .orElseThrow(() -> new IllegalArgumentException("Task not found: " + taskId));
        if (!task.getPersonaKey().equals(personaKey)) {
            throw new IllegalArgumentException("Task does not belong to persona: " + personaKey);
        }
        return taskCompletionFacade.completeTask(personaKey, taskId).getBody();
    }
}
