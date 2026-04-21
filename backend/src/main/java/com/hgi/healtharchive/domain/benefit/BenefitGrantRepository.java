package com.hgi.healtharchive.domain.benefit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BenefitGrantRepository extends JpaRepository<BenefitGrant, Long> {
    List<BenefitGrant> findByPersonaKeyOrderByGrantedAtDesc(String personaKey);
    List<BenefitGrant> findAllByOrderByGrantedAtDesc();
    Page<BenefitGrant> findAll(Pageable pageable);
}
