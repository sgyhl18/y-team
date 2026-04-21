package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.MedicationRecord;
import com.hgi.healtharchive.domain.hgi.MedicationRecordRepository;
import com.hgi.healtharchive.domain.port.ClinicalDataPort;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class JpaClinicalDataAdapter implements ClinicalDataPort {

    private final HealthProfileRepository profileRepo;
    private final ChronicDiseaseRepository chronicRepo;
    private final VitalMeasurementRepository vitalRepo;
    private final MedicationRecordRepository medicationRepo;
    private final MedicalVisitRecordRepository visitRepo;

    @Override
    public Optional<HealthProfile> findProfile(String personaKey) {
        return profileRepo.findByPersonaKey(personaKey);
    }

    @Override
    public List<HealthProfile> findAllProfiles() {
        return profileRepo.findAll();
    }

    @Override
    public List<ChronicDisease> findChronicDiseases(String personaKey) {
        return chronicRepo.findByPersonaKey(personaKey);
    }

    @Override
    public List<VitalMeasurement> findVitalsByPersonaDesc(String personaKey) {
        return vitalRepo.findByPersonaKeyOrderByMeasuredAtDesc(personaKey);
    }

    @Override
    public List<MedicationRecord> findMedications(String personaKey) {
        return medicationRepo.findByPersonaKey(personaKey);
    }

    @Override
    public List<MedicalVisitRecord> findVisitsByPersonaDesc(String personaKey) {
        return visitRepo.findByPersonaKeyOrderByVisitDateDesc(personaKey);
    }

    @Override
    public BigDecimal sumCashByPersonaAfter(String personaKey, LocalDate after) {
        return visitRepo.sumCashByPersonaKeyAndDateAfter(personaKey, after);
    }

    @Override
    public BigDecimal sumAccountByPersonaAfter(String personaKey, LocalDate after) {
        return visitRepo.sumAccountByPersonaKeyAndDateAfter(personaKey, after);
    }

    @Override
    public BigDecimal sumTotalByPersonaAfter(String personaKey, LocalDate after) {
        return visitRepo.sumTotalByPersonaKeyAndDateAfter(personaKey, after);
    }
}
