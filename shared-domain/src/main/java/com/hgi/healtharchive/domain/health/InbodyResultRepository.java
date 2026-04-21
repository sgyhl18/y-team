package com.hgi.healtharchive.domain.health;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InbodyResultRepository extends JpaRepository<InbodyResult, Long> {
    List<InbodyResult> findByPersonaKeyOrderByMeasuredAtDesc(String personaKey);
}
