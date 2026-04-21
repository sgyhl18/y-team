package com.hgi.healtharchive.domain.hgi;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ScreeningRecordRepository extends JpaRepository<ScreeningRecord, Long> {
    List<ScreeningRecord> findByPersonaKey(String personaKey);
}
