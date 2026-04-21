package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
import com.hgi.healtharchive.domain.caregap.CareGapThresholdProfile;
import com.hgi.healtharchive.domain.caregap.CareGapThresholdProfileRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.port.CareGapPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * JPA adapter for CareGapPort — PURE FORWARDING, zero business logic.
 */
@Component
@RequiredArgsConstructor
public class JpaCareGapAdapter implements CareGapPort {

    private final CareGapDefRepository defRepo;
    private final CareGapThresholdProfileRepository profileRepo;
    private final CareGapInstanceRepository instanceRepo;

    @Override
    public List<CareGapDef> findAllDefs() {
        return defRepo.findAll();
    }

    @Override
    public Optional<CareGapDef> findDefByGapCode(String gapCode) {
        return defRepo.findByGapCode(gapCode);
    }

    @Override
    public Optional<CareGapThresholdProfile> findThresholdProfileByCode(String profileCode) {
        return profileRepo.findByProfileCode(profileCode);
    }

    @Override
    public List<CareGapDef> findEnabledDefsOrdered() {
        return defRepo.findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc();
    }

    @Override
    public Optional<CareGapInstance> findInstanceById(Long id) {
        return instanceRepo.findById(id);
    }

    @Override
    public boolean instanceExistsActiveForGap(String personaKey, String gapCode, Collection<String> excludeStatuses) {
        return instanceRepo.existsByPersonaKeyAndGapCodeAndStatusNotIn(personaKey, gapCode, List.copyOf(excludeStatuses));
    }

    @Override
    public List<CareGapInstance> findInstancesByPersonaAndGapCodeAndStatus(String personaKey, String gapCode, String status) {
        return instanceRepo.findByPersonaKeyAndGapCodeAndStatus(personaKey, gapCode, status);
    }

    @Override
    public List<CareGapInstance> findInstancesByStatus(String status) {
        return instanceRepo.findByStatus(status);
    }

    @Override
    public List<CareGapInstance> findInstancesByPersona(String personaKey) {
        return instanceRepo.findByPersonaKey(personaKey);
    }

    @Override
    public CareGapInstance saveInstance(CareGapInstance instance) {
        return instanceRepo.save(instance);
    }
}
