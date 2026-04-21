package com.hgi.healtharchive.domain.health;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class EmergencyContactService {

    private static final TypeReference<List<EmergencyContact>> CONTACT_LIST = new TypeReference<>() {};
    private static final Set<String> ALLOWED_RELATIONS = Set.of("配偶", "子女", "父母", "其他");

    private final HealthProfileRepository healthProfileRepository;
    private final ObjectMapper objectMapper;

    public List<EmergencyContact> getContacts(String personaKey) {
        HealthProfile profile = healthProfileRepository.findByPersonaKey(personaKey)
                .orElseThrow(() -> new IllegalArgumentException("Health profile not found: " + personaKey));
        return parseContacts(profile.getEmergencyContacts());
    }

    @Transactional
    public void updateContacts(String personaKey, List<EmergencyContact> contacts) {
        validateContacts(contacts);
        HealthProfile profile = healthProfileRepository.findByPersonaKey(personaKey)
                .orElseThrow(() -> new IllegalArgumentException("Health profile not found: " + personaKey));
        profile.setEmergencyContacts(writeContacts(contacts));
        healthProfileRepository.save(profile);
    }

    public List<String> getSortedPhones(String personaKey) {
        return getContacts(personaKey).stream()
                .sorted(Comparator.comparingInt(EmergencyContact::priority))
                .map(EmergencyContact::phone)
                .filter(phone -> phone != null && !phone.isBlank())
                .toList();
    }

    public boolean hasAtLeastOneContact(String personaKey) {
        return !getContacts(personaKey).isEmpty();
    }

    private void validateContacts(List<EmergencyContact> contacts) {
        if (contacts == null || contacts.isEmpty() || contacts.size() > 3) {
            throw new IllegalArgumentException("紧急联系人至少 1 个，最多 3 个");
        }
        Set<Integer> priorities = contacts.stream().map(EmergencyContact::priority).collect(java.util.stream.Collectors.toSet());
        if (priorities.size() != contacts.size()) {
            throw new IllegalArgumentException("联系人 priority 不可重复");
        }
        for (EmergencyContact contact : contacts) {
            if (contact == null || isBlank(contact.name()) || isBlank(contact.phone())) {
                throw new IllegalArgumentException("紧急联系人姓名和电话不能为空");
            }
            if (!ALLOWED_RELATIONS.contains(contact.relation())) {
                throw new IllegalArgumentException("紧急联系人关系不合法");
            }
            if (contact.priority() < 1 || contact.priority() > 3) {
                throw new IllegalArgumentException("紧急联系人 priority 仅允许 1-3");
            }
        }
    }

    private List<EmergencyContact> parseContacts(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(raw, CONTACT_LIST).stream()
                    .sorted(Comparator.comparingInt(EmergencyContact::priority))
                    .toList();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to parse emergency contacts", ex);
        }
    }

    private String writeContacts(List<EmergencyContact> contacts) {
        try {
            return objectMapper.writeValueAsString(contacts.stream()
                    .sorted(Comparator.comparingInt(EmergencyContact::priority))
                    .toList());
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to write emergency contacts", ex);
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
