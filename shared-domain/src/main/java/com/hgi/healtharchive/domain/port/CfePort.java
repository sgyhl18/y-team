package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistory;

import java.util.List;
import java.util.Optional;

/**
 * Port for CFE definition/result persistence.
 * Adapters must be pure forwarding with no business logic.
 */
public interface CfePort {

    List<CfeFeatureDef> findDefsBySemanticRole(String semanticRole);

    List<CfeFeatureDef> findAllEnabledDefs();

    Optional<CfeFeatureResult> findResultByPersonaAndFeature(String personaKey, String featureCode);

    List<CfeFeatureResult> findResultsByPersonaAndTruthState(String personaKey, String truthState);

    List<CfeFeatureResult> findResultsByPersona(String personaKey);

    CfeFeatureResult saveResult(CfeFeatureResult result);

    CfeFeatureResultHistory saveHistory(CfeFeatureResultHistory history);
}
