package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStat;
import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStatRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import com.hgi.healtharchive.domain.record.PhysicalExamReport;
import com.hgi.healtharchive.domain.record.PhysicalExamReportRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminPatientService {

    private final HealthProfileRepository       profileRepo;
    private final HgiScoreRepository            hgiScoreRepo;
    private final ChronicDiseaseRepository      chronicRepo;
    private final VitalMeasurementRepository    vitalRepo;
    private final MedicalVisitRecordRepository  visitRepo;
    private final PhysicalExamReportRepository  examRepo;
    private final ProfileTaskRepository         taskRepo;
    private final AnnualInsuranceStatRepository annualStatRepo;

    // ── Detail bundle ─────────────────────────────────────────────────────────

    public Map<String, Object> getDetail(String personaKey) {
        HealthProfile profile = profileRepo.findByPersonaKey(personaKey)
            .orElseThrow(() -> new IllegalArgumentException("Profile not found: " + personaKey));

        Map<String, Object> m = new HashMap<>();
        m.put("profile", profile);
        m.put("latestScore", hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey).orElse(null));
        m.put("chronicDiseases", chronicRepo.findByPersonaKey(personaKey));
        m.put("vitals", vitalRepo.findByPersonaKeyOrderByMeasuredAtDesc(personaKey));
        m.put("visits", visitRepo.findByPersonaKeyOrderByVisitDateDesc(personaKey));
        m.put("exams", examRepo.findByPersonaKeyOrderByExamDateDesc(personaKey));
        m.put("tasks", taskRepo.findByPersonaKeyOrderByPriorityDesc(personaKey));
        m.put("annualStats", annualStatRepo.findByPersonaKeyOrderByStatYearDesc(personaKey));
        return m;
    }

    // ── Annual insurance stats ─────────────────────────────────────────────────

    public AnnualInsuranceStat saveAnnualStat(String personaKey, AnnualInsuranceStat body) {
        body.setPersonaKey(personaKey);
        if (body.getCreatedAt() == null) body.setCreatedAt(LocalDateTime.now());
        return annualStatRepo.save(body);
    }

    public void deleteAnnualStat(Long id) {
        annualStatRepo.deleteById(id);
    }

    // ── Chronic disease ───────────────────────────────────────────────────────

    public ChronicDisease addChronicDisease(String personaKey, ChronicDisease body) {
        body.setPersonaKey(personaKey);
        return chronicRepo.save(body);
    }

    public void deleteChronicDisease(Long id) {
        chronicRepo.deleteById(id);
    }

    // ── Vital measurement ─────────────────────────────────────────────────────

    public VitalMeasurement addVital(String personaKey, VitalMeasurement body) {
        body.setPersonaKey(personaKey);
        if (body.getMeasuredAt() == null) body.setMeasuredAt(LocalDateTime.now());
        return vitalRepo.save(body);
    }

    public void deleteVital(Long id) {
        vitalRepo.deleteById(id);
    }

    // ── Medical visit ─────────────────────────────────────────────────────────

    public MedicalVisitRecord addVisit(String personaKey, MedicalVisitRecord body) {
        body.setPersonaKey(personaKey);
        return visitRepo.save(body);
    }

    public void deleteVisit(Long id) {
        visitRepo.deleteById(id);
    }

    // ── Physical exam ─────────────────────────────────────────────────────────

    public PhysicalExamReport addExam(String personaKey, PhysicalExamReport body) {
        body.setPersonaKey(personaKey);
        return examRepo.save(body);
    }

    public void deleteExam(Long id) {
        examRepo.deleteById(id);
    }

    // ── Task ──────────────────────────────────────────────────────────────────

    public ProfileTask updateTask(Long id, Map<String, Object> body) {
        ProfileTask task = taskRepo.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Task not found: " + id));
        if (body.containsKey("completed")) {
            task.setCompleted(Boolean.parseBoolean(body.get("completed").toString()));
        }
        return taskRepo.save(task);
    }

    public List<ProfileTask> getTasksByPersonaKey(String personaKey) {
        return taskRepo.findByPersonaKeyOrderByPriorityDesc(personaKey);
    }
}
