package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.hgi.MedicationRecord;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Read-only clinical data port for the most-shared cross-domain repositories.
 * Adapters must be pure forwarding with no business logic.
 */
public interface ClinicalDataPort {

    Optional<HealthProfile> findProfile(String personaKey);

    List<HealthProfile> findAllProfiles();

    List<ChronicDisease> findChronicDiseases(String personaKey);

    List<VitalMeasurement> findVitalsByPersonaDesc(String personaKey);

    List<MedicationRecord> findMedications(String personaKey);

    List<MedicalVisitRecord> findVisitsByPersonaDesc(String personaKey);

    BigDecimal sumCashByPersonaAfter(String personaKey, LocalDate after);

    BigDecimal sumAccountByPersonaAfter(String personaKey, LocalDate after);

    BigDecimal sumTotalByPersonaAfter(String personaKey, LocalDate after);
}
