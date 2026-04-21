package com.hgi.healtharchive.domain.profile;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProfileService {

    private final HealthProfileRepository repository;

    public List<HealthProfile> getAllProfiles() {
        return repository.findAllByOrderByIdAsc();
    }

    public HealthProfile getByKey(String personaKey) {
        return repository.findByPersonaKey(personaKey)
            .orElseThrow(() -> new IllegalArgumentException("Profile not found: " + personaKey));
    }
}
