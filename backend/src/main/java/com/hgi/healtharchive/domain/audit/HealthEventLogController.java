package com.hgi.healtharchive.domain.audit;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class HealthEventLogController {

    private final HealthEventLogService service;

    /** 获取参保人证据链事件日志（按时间倒序） */
    @GetMapping("/health/{personaKey}/event-log")
    public List<HealthEventLog> getEventLog(@PathVariable String personaKey) {
        return service.getEventLog(personaKey);
    }

    /** 按事件类型过滤 */
    @GetMapping("/health/{personaKey}/event-log/{eventType}")
    public List<HealthEventLog> getEventsByType(@PathVariable String personaKey,
                                                @PathVariable String eventType) {
        return service.getEventsByType(personaKey, eventType);
    }
}
