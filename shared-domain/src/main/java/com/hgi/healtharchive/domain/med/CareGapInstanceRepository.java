package com.hgi.healtharchive.domain.med;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;

public interface CareGapInstanceRepository extends JpaRepository<CareGapInstance, Long> {
    List<CareGapInstance> findAllByOrderByDueDateAsc();
    List<CareGapInstance> findByStatus(String status);
    long countByStatus(String status);
    boolean existsByPersonaKeyAndGapCodeAndStatusNotIn(String personaKey, String gapCode, java.util.List<String> statuses);
    List<CareGapInstance> findByPersonaKey(String personaKey);
    Page<CareGapInstance> findByPersonaKeyIn(Collection<String> personaKeys, Pageable pageable);
    List<CareGapInstance> findByPersonaKeyAndGapCodeAndStatus(String personaKey, String gapCode, String status);
    List<CareGapInstance> findByPersonaKeyAndGapCodeAndStatusIn(String personaKey, String gapCode, Collection<String> statuses);
}
