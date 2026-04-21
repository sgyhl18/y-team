package com.hgi.healtharchive.domain.ltcdispatch;

import com.hgi.healtharchive.common.ConflictException;
import com.hgi.healtharchive.domain.auth.User;
import com.hgi.healtharchive.domain.auth.UserRepository;
import com.hgi.healtharchive.domain.homevisit.HomeVisitRecord;
import com.hgi.healtharchive.domain.homevisit.HomeVisitRepository;
import com.hgi.healtharchive.domain.ltc.LtcCarePlanItem;
import com.hgi.healtharchive.domain.ltc.LtcCarePlanItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class LtcDispatchService {

    private final LtcCaregiverRepository caregiverRepository;
    private final HomeVisitRepository homeVisitRepository;
    private final UserRepository userRepository;
    private final LtcCarePlanItemRepository carePlanItemRepository;

    public List<Map<String, Object>> getAll() {
        return caregiverRepository.findAll().stream()
                .map(this::toMap)
                .collect(Collectors.toList());
    }

    private Map<String, Object> toMap(LtcCaregiver c) {
        List<String> specs = (c.getSpecialties() != null && !c.getSpecialties().isBlank())
                ? Arrays.asList(c.getSpecialties().split(","))
                : List.of();
        User user = c.getCaregiverKey() != null ? userRepository.findByUserKey(c.getCaregiverKey()).orElse(null) : null;
        String availabilityStatus = user != null && user.getAvailabilityStatus() != null
                ? user.getAvailabilityStatus()
                : ((c.getAvailable() != null && c.getAvailable()) ? "AVAILABLE" : "PAUSED");
        long activeOrders = c.getCaregiverKey() != null && !c.getCaregiverKey().isBlank()
                ? homeVisitRepository.countByCaregiverKeyAndStatusIn(c.getCaregiverKey(), List.of("scheduled", "in_progress"))
                : 0;
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", c.getId());
        result.put("name", c.getName());
        result.put("phone", c.getPhone() != null ? c.getPhone() : "");
        result.put("org", c.getOrg() != null ? c.getOrg() : "");
        result.put("rating", c.getRating() != null ? c.getRating() : BigDecimal.valueOf(5.0));
        result.put("specialties", specs);
        result.put("available", "AVAILABLE".equals(availabilityStatus));
        result.put("availabilityStatus", availabilityStatus);
        result.put("pausedUntil", user != null ? user.getPausedUntil() : null);
        result.put("activeOrders", activeOrders);
        return result;
    }

    public List<Map<String, Object>> getPausedCaregivers() {
        return getAll().stream()
                .filter(item -> Objects.equals(item.get("availabilityStatus"), "PAUSED"))
                .toList();
    }

    @Transactional
    public Map<String, Object> generateVisit(String personaKey) {
        List<LtcCarePlanItem> plans = carePlanItemRepository.findByPersonaKeyOrderByCategoryAsc(personaKey);
        if (plans.isEmpty()) {
            throw new IllegalArgumentException("No care plan items found for personaKey: " + personaKey);
        }
        LtcCarePlanItem plan = plans.get(0);

        LtcCaregiver caregiver = caregiverRepository.findAll().stream()
                .filter(c -> c.getCaregiverKey() != null && !c.getCaregiverKey().isBlank())
                .filter(c -> Boolean.TRUE.equals(c.getAvailable()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No available caregiver found"));

        HomeVisitRecord visit = new HomeVisitRecord();
        visit.setCarePlanId(plan.getId());
        visit.setPatientKey(personaKey);
        visit.setCaregiverKey(caregiver.getCaregiverKey());
        visit.setVisitDate(LocalDate.now());
        visit.setScheduledTime("09:00");
        visit.setStatus("scheduled");
        homeVisitRepository.save(visit);

        return Map.of(
                "visitId", visit.getId(),
                "personaKey", personaKey,
                "caregiverKey", caregiver.getCaregiverKey(),
                "visitDate", visit.getVisitDate().toString(),
                "status", visit.getStatus()
        );
    }

    @Transactional
    public Map<String, Object> assignVisit(Long visitId, String caregiverKey) {
        HomeVisitRecord visit = homeVisitRepository.findById(visitId)
                .orElseThrow(() -> new IllegalArgumentException("Visit not found: " + visitId));
        User caregiverUser = userRepository.findByUserKey(caregiverKey)
                .orElseThrow(() -> new IllegalArgumentException("Caregiver not found: " + caregiverKey));
        if ("PAUSED".equalsIgnoreCase(caregiverUser.getAvailabilityStatus())) {
            throw new ConflictException("照护师当前处于暂停接单状态", Map.of(
                    "conflict", true,
                    "reason", "CAREGIVER_PAUSED",
                    "caregiverKey", caregiverKey
            ));
        }

        LocalDateTime newStart = parseVisitStart(visit);
        LocalDateTime newEnd = parseVisitEnd(visit, newStart);
        Set<String> occupiedStatuses = Set.of("scheduled", "checked_in", "in_progress", "patient_confirmed");
        HomeVisitRecord conflicting = homeVisitRepository
                .findByCaregiverKeyAndVisitDateBetweenOrderByVisitDateAscScheduledTimeAsc(
                        caregiverKey, visit.getVisitDate(), visit.getVisitDate())
                .stream()
                .filter(existing -> !existing.getId().equals(visitId))
                .filter(existing -> occupiedStatuses.contains(normalize(existing.getStatus())))
                .filter(existing -> overlaps(newStart, newEnd, parseVisitStart(existing), parseVisitEnd(existing, parseVisitStart(existing))))
                .findFirst()
                .orElse(null);
        if (conflicting != null) {
            throw new ConflictException("照护师在该时间段已有服务安排", Map.of(
                    "conflict", true,
                    "conflictingVisitId", conflicting.getId(),
                    "caregiverKey", caregiverKey
            ));
        }
        visit.setCaregiverKey(caregiverKey);
        visit.setStatus("scheduled");
        homeVisitRepository.save(visit);
        return Map.of(
                "visitId", visit.getId(),
                "caregiverKey", caregiverKey,
                "status", visit.getStatus()
        );
    }

    private String normalize(String status) {
        return status == null ? "" : status.trim().toLowerCase();
    }

    private boolean overlaps(LocalDateTime leftStart, LocalDateTime leftEnd, LocalDateTime rightStart, LocalDateTime rightEnd) {
        return leftStart.isBefore(rightEnd) && rightStart.isBefore(leftEnd);
    }

    private LocalDateTime parseVisitStart(HomeVisitRecord visit) {
        String raw = visit.getScheduledTime();
        if (raw == null || raw.isBlank()) {
            return visit.getVisitDate().atTime(9, 0);
        }
        String start = raw.contains("-") ? raw.split("-")[0].trim() : raw.trim();
        return visit.getVisitDate().atTime(LocalTime.parse(start.length() == 4 ? "0" + start : start));
    }

    private LocalDateTime parseVisitEnd(HomeVisitRecord visit, LocalDateTime start) {
        String raw = visit.getScheduledTime();
        if (raw != null && raw.contains("-")) {
            String end = raw.split("-")[1].trim();
            return visit.getVisitDate().atTime(LocalTime.parse(end.length() == 4 ? "0" + end : end));
        }
        return start.plusHours(1);
    }
}
