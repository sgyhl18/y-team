package com.hgi.healtharchive.domain.plan;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PersonalActionPlanRepository extends JpaRepository<PersonalActionPlan, Long> {
    List<PersonalActionPlan> findByPersonaKey(String personaKey);
    Page<PersonalActionPlan> findByPersonaKey(String personaKey, Pageable pageable);
    Page<PersonalActionPlan> findByPersonaKeyIn(Collection<String> personaKeys, Pageable pageable);
    List<PersonalActionPlan> findByPersonaKeyAndStatusIn(String personaKey, Collection<String> statuses);
    List<PersonalActionPlan> findByPersonaKeyAndPlanCodeAndStatusIn(
            String personaKey, String planCode, Collection<String> statuses);
    Optional<PersonalActionPlan> findFirstByPersonaKeyAndPlanCodeAndStatusIn(
            String personaKey, String planCode, Collection<String> statuses);
}
