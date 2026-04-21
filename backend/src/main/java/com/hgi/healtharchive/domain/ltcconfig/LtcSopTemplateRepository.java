package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface LtcSopTemplateRepository extends JpaRepository<LtcSopTemplate, Long> {
    List<LtcSopTemplate> findAllByOrderByCodeAsc();
    List<LtcSopTemplate> findByRole(String role);
    Optional<LtcSopTemplate> findByCode(String code);
}
