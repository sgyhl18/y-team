package com.hgi.healtharchive.domain.tag;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserTagChangeLogRepository extends JpaRepository<UserTagChangeLog, Long> {
    List<UserTagChangeLog> findByPersonaKeyOrderByComputedAtDesc(String personaKey);
}

