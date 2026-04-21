package com.hgi.healtharchive.domain.audit;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class HealthEventLogService {

    private final HealthEventLogRepository repo;
    private final ObjectMapper objectMapper;

    /** Append-Only: 只允许新增，不提供 update/delete 方法 */
    public HealthEventLog logEvent(String personaKey, String eventType,
                                   String sourceDomain, String sourceId,
                                   String summary, String dataJson) {
        HealthEventLog log = new HealthEventLog();
        log.setPersonaKey(personaKey);
        log.setEventType(eventType);
        log.setSourceDomain(sourceDomain);
        log.setSourceId(sourceId);
        log.setEventSummary(summary);
        log.setEventData(dataJson);
        log.setOccurredAt(LocalDateTime.now());
        return repo.save(log);
    }

    public List<HealthEventLog> getEventLog(String personaKey) {
        return repo.findByPersonaKeyOrderByOccurredAtDesc(personaKey);
    }

    public List<HealthEventLog> getEventsByType(String personaKey, String eventType) {
        return repo.findByPersonaKeyAndEventTypeOrderByOccurredAtDesc(personaKey, eventType);
    }

    public HealthEventLog logAgentEvent(String personaKey,
                                        String eventType,
                                        String sourceDomain,
                                        String sourceId,
                                        String actorKey,
                                        String entityType,
                                        String entityId,
                                        String summary,
                                        Object context,
                                        Object result,
                                        String ruleVersion) {
        try {
            HealthEventLog log = new HealthEventLog();
            log.setPersonaKey(personaKey);
            log.setEventType(eventType);
            log.setEventCategory(HealthEventType.CAT_BUSINESS);
            log.setSourceDomain(sourceDomain);
            log.setSourceId(sourceId);
            log.setActorKey(actorKey);
            log.setEntityType(entityType);
            log.setEntityId(entityId);
            log.setEventSummary(summary);
            log.setEventData(writeJsonSilently(java.util.Map.of(
                    "context", context,
                    "result", result
            )));
            log.setContextJson(writeJsonSilently(context));
            log.setResultJson(writeJsonSilently(result));
            log.setRuleVersion(ruleVersion);
            log.setOccurredAt(LocalDateTime.now());
            return repo.save(log);
        } catch (Exception e) {
            log.warn("health_event_log write failed: type={}, persona={}, entityType={}, entityId={}, error={}",
                    eventType, personaKey, entityType, entityId, e.getMessage());
            return null;
        }
    }

    private String writeJsonSilently(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return "{\"serializationError\":true}";
        }
    }
}
