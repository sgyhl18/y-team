package com.hgi.healtharchive.domain.hgi;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface MemberPolicyRepository extends JpaRepository<MemberPolicy, Long> {

    List<MemberPolicy> findByPersonaKeyAndActiveTrue(String personaKey);

    Optional<MemberPolicy> findByPersonaKeyAndProductCode(String personaKey, String productCode);

    @Query("SELECT COUNT(DISTINCT m.personaKey) FROM MemberPolicy m WHERE COALESCE(m.active, true) = true")
    long countDistinctActivePersonaKeys();
}
