package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapThresholdProfile;
import com.hgi.healtharchive.domain.med.CareGapInstance;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * CareGap data port — abstracts care-gap definition and instance persistence.
 * Adapters must be pure forwarding with no business logic.
 */
public interface CareGapPort {

    List<CareGapDef> findAllDefs();

    Optional<CareGapDef> findDefByGapCode(String gapCode);

    Optional<CareGapThresholdProfile> findThresholdProfileByCode(String profileCode);

    List<CareGapDef> findEnabledDefsOrdered();

    Optional<CareGapInstance> findInstanceById(Long id);

    boolean instanceExistsActiveForGap(String personaKey, String gapCode, Collection<String> excludeStatuses);

    List<CareGapInstance> findInstancesByPersonaAndGapCodeAndStatus(String personaKey, String gapCode, String status);

    List<CareGapInstance> findInstancesByStatus(String status);

    List<CareGapInstance> findInstancesByPersona(String personaKey);

    CareGapInstance saveInstance(CareGapInstance instance);
}
