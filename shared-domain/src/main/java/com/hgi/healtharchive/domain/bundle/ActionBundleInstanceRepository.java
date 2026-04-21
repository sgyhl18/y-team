package com.hgi.healtharchive.domain.bundle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ActionBundleInstanceRepository extends JpaRepository<ActionBundleInstance, Long> {
    List<ActionBundleInstance> findByPersonaKey(String personaKey);
    List<ActionBundleInstance> findByPersonaKeyAndStatusIn(String personaKey, Collection<String> statuses);
    List<ActionBundleInstance> findByParentPlanId(Long parentPlanId);
    List<ActionBundleInstance> findByParentPlanIdAndStatusIn(Long parentPlanId, Collection<String> statuses);
    List<ActionBundleInstance> findByPersonaKeyAndBundleCodeAndStatus(
            String personaKey, String bundleCode, String status);
    Optional<ActionBundleInstance> findFirstByPersonaKeyAndSourceWorkflowProposalId(
            String personaKey, String sourceWorkflowProposalId);
}
