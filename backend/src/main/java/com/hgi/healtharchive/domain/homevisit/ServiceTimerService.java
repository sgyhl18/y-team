package com.hgi.healtharchive.domain.homevisit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ServiceTimerService {

    private final ServiceTimerEventRepository eventRepository;
    private final HomeVisitRepository homeVisitRepository;
    private final ObjectMapper objectMapper;

    @Transactional
    public ServiceTimerEvent recordEvent(Long visitId,
                                         Long itemId,
                                         String eventType,
                                         int accumulatedSec,
                                         String actorId,
                                         String actorRole,
                                         String deviceId,
                                         String geolocation) {
        ServiceTimerEvent event = eventRepository.save(ServiceTimerEvent.builder()
                .visitId(visitId)
                .itemId(itemId)
                .eventType(eventType)
                .accumulatedSec(accumulatedSec)
                .actorId(actorId)
                .actorRole(actorRole)
                .deviceId(deviceId)
                .geolocation(geolocation)
                .build());
        HomeVisitRecord visit = homeVisitRepository.findById(visitId)
                .orElseThrow(() -> new IllegalArgumentException("Visit not found: " + visitId));
        Map<String, Object> snapshot = mergeSnapshot(readSnapshot(visit.getTimerStateJson()), event);
        visit.setTimerStateJson(writeJson(snapshot));
        homeVisitRepository.saveAndFlush(visit);
        return event;
    }

    public Map<String, Object> getCurrentState(Long visitId) {
        Map<String, Object> rebuilt = rebuildFromHistory(visitId);
        if (!rebuilt.isEmpty() && rebuilt.get("total") != null) {
            return rebuilt;
        }
        return homeVisitRepository.findById(visitId)
                .map(HomeVisitRecord::getTimerStateJson)
                .map(this::readSnapshot)
                .orElseGet(LinkedHashMap::new);
    }

    public List<ServiceTimerEvent> getEventHistory(Long visitId) {
        return eventRepository.findByVisitIdOrderByCreatedAtAsc(visitId);
    }

    private Map<String, Object> readSnapshot(String json) {
        if (json == null || json.isBlank()) {
            return new LinkedHashMap<>();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException e) {
            return new LinkedHashMap<>();
        }
    }

    private Map<String, Object> mergeSnapshot(Map<String, Object> current, ServiceTimerEvent event) {
        Map<String, Object> snapshot = new LinkedHashMap<>(current);
        Map<String, Object> items = readItems(snapshot.get("items"));
        if (event.getItemId() != null) {
            items.put(String.valueOf(event.getItemId()), event.getAccumulatedSec());
        }
        snapshot.put("total", event.getAccumulatedSec());
        snapshot.put("items", items);
        snapshot.put("current_item", event.getItemId());
        snapshot.put("paused", "PAUSE".equalsIgnoreCase(event.getEventType()));
        snapshot.put("last_updated_at", event.getCreatedAt().toString());
        return snapshot;
    }

    private Map<String, Object> rebuildFromHistory(Long visitId) {
        List<ServiceTimerEvent> history = new ArrayList<>(eventRepository.findByVisitIdOrderByCreatedAtAsc(visitId));
        history.sort(Comparator.comparing(ServiceTimerEvent::getCreatedAt).thenComparing(ServiceTimerEvent::getId));
        Map<String, Object> snapshot = new LinkedHashMap<>();
        Map<String, Object> items = new LinkedHashMap<>();
        snapshot.put("items", items);
        for (ServiceTimerEvent event : history) {
            if (event.getItemId() != null) {
                items.put(String.valueOf(event.getItemId()), event.getAccumulatedSec());
            }
            snapshot.put("total", event.getAccumulatedSec());
            snapshot.put("current_item", event.getItemId());
            snapshot.put("paused", "PAUSE".equalsIgnoreCase(event.getEventType()));
            snapshot.put("last_updated_at", event.getCreatedAt().toString());
        }
        return snapshot;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> readItems(Object rawItems) {
        if (rawItems instanceof Map<?, ?> map) {
            Map<String, Object> items = new LinkedHashMap<>();
            map.forEach((key, value) -> items.put(String.valueOf(key), value));
            return items;
        }
        return new LinkedHashMap<>();
    }

    private String writeJson(Map<String, Object> data) {
        try {
            return objectMapper.writeValueAsString(data);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException(e);
        }
    }
}
