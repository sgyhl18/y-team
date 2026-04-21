package com.hgi.healtharchive.domain.task;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TaskActivityService {

    private final TaskActivityLogRepository taskActivityLogRepository;
    private final ObjectMapper objectMapper;

    @Transactional
    public TaskActivityLog addActivity(Long taskId,
                                       String userId,
                                       String userName,
                                       String userRole,
                                       String actionType,
                                       String note,
                                       Object mentionUsers,
                                       Object attachments) {
        return taskActivityLogRepository.save(TaskActivityLog.builder()
                .taskId(taskId)
                .userId(userId)
                .userName(userName == null || userName.isBlank() ? userId : userName)
                .userRole(userRole == null || userRole.isBlank() ? "doctor" : userRole)
                .actionType(actionType == null || actionType.isBlank() ? "COMMENT" : actionType)
                .note(note)
                .mentionUsersJson(writeJson(mentionUsers))
                .attachmentUrlsJson(writeJson(attachments))
                .build());
    }

    public List<TaskActivityLog> getActivities(Long taskId) {
        return taskActivityLogRepository.findByTaskIdOrderByCreatedAtAsc(taskId);
    }

    private String writeJson(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Failed to serialize activity payload", e);
        }
    }
}

