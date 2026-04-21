package com.hgi.healtharchive.domain.med;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MedContractRepository extends JpaRepository<MedContract, Long> {
    List<MedContract> findAllByOrderByContractDateDesc();
    List<MedContract> findByStatus(String status);
    List<MedContract> findByPersonaKey(String personaKey);
}
