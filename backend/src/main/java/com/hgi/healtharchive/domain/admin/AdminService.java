package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.PageUtil;
import com.hgi.healtharchive.domain.appointment.Appointment;
import com.hgi.healtharchive.domain.appointment.AppointmentRepository;
import com.hgi.healtharchive.domain.audit.HealthEventLogService;
import com.hgi.healtharchive.domain.audit.HealthEventType;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.HgiFacade;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final HealthProfileRepository profileRepo;
    private final HgiScoreRepository hgiScoreRepo;
    private final HgiFacade hgiFacade;
    private final AppointmentRepository appointmentRepo;
    private final VitalMeasurementRepository vitalRepo;
    private final ProfileTaskRepository taskRepo;
    private final HealthEventLogService healthEventLogService;

    public Map<String, Object> getStats() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalPatients", profileRepo.count());
        stats.put("totalAppointments", appointmentRepo.count());
        stats.put("totalVitals", vitalRepo.count());
        stats.put("pendingTasks", taskRepo.countByCompletedFalse());
        return stats;
    }

    public List<Map<String, Object>> getPatients() {
        return profileRepo.findAll().stream()
            .map(p -> {
                Optional<HgiScore> score = hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(p.getPersonaKey());
                Map<String, Object> m = new HashMap<>();
                m.put("profile", p);
                m.put("hScore", score.map(HgiScore::getHScore).orElse(0));
                m.put("pScore", score.map(HgiScore::getPScore).orElse(0));
                m.put("riskLevel", score.map(s -> s.getRiskLevel() != null ? s.getRiskLevel() : "normal").orElse("normal"));
                return m;
            })
            .toList();
    }

    public Page<Appointment> getAppointments(int page, int size, String dateRange) {
        Pageable pageable = PageUtil.ofAdmin(page, size, "createdAt", Sort.Direction.DESC);
        if (isAllRange(dateRange)) {
            return appointmentRepo.findAllByOrderByCreatedAtDesc(pageable);
        }
        LocalDate from = LocalDate.now().minusDays(30);
        return appointmentRepo.findByAppointmentDateGreaterThanEqualOrderByCreatedAtDesc(from, pageable);
    }

    public Map<String, Object> getAppointmentSummary(String dateRange) {
        LocalDate from = LocalDate.now().minusDays(30);
        boolean allRange = isAllRange(dateRange);
        long total = allRange ? appointmentRepo.count() : appointmentRepo.countByAppointmentDateGreaterThanEqual(from);
        long confirmed = allRange
                ? appointmentRepo.findAll().stream().filter(a -> "CONFIRMED".equalsIgnoreCase(a.getStatus())).count()
                : appointmentRepo.countByAppointmentDateGreaterThanEqualAndStatus(from, "CONFIRMED");
        long completed = allRange
                ? appointmentRepo.findAll().stream().filter(a -> "COMPLETED".equalsIgnoreCase(a.getStatus())).count()
                : appointmentRepo.countByAppointmentDateGreaterThanEqualAndStatus(from, "COMPLETED");
        long cancelled = allRange
                ? appointmentRepo.findAll().stream().filter(a -> "CANCELLED".equalsIgnoreCase(a.getStatus())).count()
                : appointmentRepo.countByAppointmentDateGreaterThanEqualAndStatus(from, "CANCELLED");

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", total);
        summary.put("confirmedCount", confirmed);
        summary.put("completedCount", completed);
        summary.put("cancelledCount", cancelled);
        summary.put("dateRange", allRange ? "all" : "30d");
        return summary;
    }

    public Appointment updateAppointmentStatus(Long id, String status) {
        Appointment appt = appointmentRepo.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Appointment not found: " + id));
        appt.setStatus(status);
        return appointmentRepo.save(appt);
    }

    public HgiScore recalculateScore(String personaKey) {
        Integer oldScore = hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
                .map(HgiScore::getHScore)
                .orElse(null);
        HgiScore score = hgiFacade.recalculate(personaKey);
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("personaKey", personaKey);
        context.put("triggerSource", "ADMIN_RECALCULATE");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("oldScore", oldScore);
        result.put("newScore", score != null ? score.getHScore() : null);
        result.put("delta", oldScore != null && score != null && score.getHScore() != null
                ? score.getHScore() - oldScore
                : null);
        result.put("layerCode", score != null ? score.getLayerCode() : null);
        healthEventLogService.logAgentEvent(
                personaKey,
                HealthEventType.HGI_RECALCULATED,
                "hgi",
                score != null && score.getId() != null ? String.valueOf(score.getId()) : personaKey,
                "admin",
                "hgi_score",
                score != null && score.getId() != null ? String.valueOf(score.getId()) : null,
                "HGI 分数已重算",
                context,
                result,
                null
        );
        return score;
    }

    public List<HgiScore> recalculateAll() {
        return profileRepo.findAllByOrderByIdAsc().stream()
            .map(p -> recalculateScore(p.getPersonaKey()))
            .toList();
    }

    public List<HgiScore> getScoreHistory(String personaKey) {
        return hgiScoreRepo.findByPersonaKeyOrderByCalculatedAtDesc(personaKey);
    }

    private boolean isAllRange(String dateRange) {
        return "all".equalsIgnoreCase(dateRange);
    }
}
