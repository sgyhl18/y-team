package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;
import com.hgi.healtharchive.domain.cfe.CfeFeatureDefRepository;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistory;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistoryRepository;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultRepository;
import com.hgi.healtharchive.domain.port.CfePort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class JpaCfeAdapter implements CfePort {

    private final CfeFeatureDefRepository defRepo;
    private final CfeFeatureResultRepository resultRepo;
    private final CfeFeatureResultHistoryRepository historyRepo;

    @Override
    public List<CfeFeatureDef> findDefsBySemanticRole(String semanticRole) {
        return defRepo.findBySemanticRoleAndEnabledTrue(semanticRole);
    }

    @Override
    public List<CfeFeatureDef> findAllEnabledDefs() {
        return defRepo.findByEnabledTrue();
    }

    @Override
    public Optional<CfeFeatureResult> findResultByPersonaAndFeature(String personaKey, String featureCode) {
        return resultRepo.findByPersonaKeyAndFeatureCode(personaKey, featureCode);
    }

    @Override
    public List<CfeFeatureResult> findResultsByPersonaAndTruthState(String personaKey, String truthState) {
        return resultRepo.findByPersonaKeyAndTruthState(personaKey, truthState);
    }

    @Override
    public List<CfeFeatureResult> findResultsByPersona(String personaKey) {
        return resultRepo.findByPersonaKey(personaKey);
    }

    @Override
    public CfeFeatureResult saveResult(CfeFeatureResult result) {
        return resultRepo.save(result);
    }

    @Override
    public CfeFeatureResultHistory saveHistory(CfeFeatureResultHistory history) {
        return historyRepo.save(history);
    }
}
