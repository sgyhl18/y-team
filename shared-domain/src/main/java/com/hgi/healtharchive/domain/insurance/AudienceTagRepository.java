package com.hgi.healtharchive.domain.insurance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AudienceTagRepository extends JpaRepository<AudienceTag, Long> {
    List<AudienceTag> findAllByOrderBySortOrderAscLabelAsc();
    boolean existsByValue(String value);
}
