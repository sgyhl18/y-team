package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStat;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import com.hgi.healtharchive.domain.record.PhysicalExamReport;
import com.hgi.healtharchive.domain.task.ProfileTask;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/admin/patients")
@RequiredArgsConstructor
public class AdminPatientController {

    private final AdminPatientService service;

    @GetMapping("/{key}/detail")
    public ApiResponse<Map<String, Object>> detail(@PathVariable String key) {
        return ApiResponse.ok(service.getDetail(key));
    }

    // ── Chronic disease ───────────────────────────────────────────────────────

    @PostMapping("/{key}/chronic")
    public ApiResponse<ChronicDisease> addChronic(@PathVariable String key,
                                                   @RequestBody ChronicDisease body) {
        return ApiResponse.ok(service.addChronicDisease(key, body));
    }

    @DeleteMapping("/chronic/{id}")
    public ApiResponse<Void> deleteChronic(@PathVariable Long id) {
        service.deleteChronicDisease(id);
        return ApiResponse.ok(null);
    }

    // ── Vital measurement ─────────────────────────────────────────────────────

    @PostMapping("/{key}/vitals")
    public ApiResponse<VitalMeasurement> addVital(@PathVariable String key,
                                                   @RequestBody VitalMeasurement body) {
        return ApiResponse.ok(service.addVital(key, body));
    }

    @DeleteMapping("/vitals/{id}")
    public ApiResponse<Void> deleteVital(@PathVariable Long id) {
        service.deleteVital(id);
        return ApiResponse.ok(null);
    }

    // ── Medical visit ─────────────────────────────────────────────────────────

    @PostMapping("/{key}/visits")
    public ApiResponse<MedicalVisitRecord> addVisit(@PathVariable String key,
                                                     @RequestBody MedicalVisitRecord body) {
        return ApiResponse.ok(service.addVisit(key, body));
    }

    @DeleteMapping("/visits/{id}")
    public ApiResponse<Void> deleteVisit(@PathVariable Long id) {
        service.deleteVisit(id);
        return ApiResponse.ok(null);
    }

    // ── Physical exam ─────────────────────────────────────────────────────────

    @PostMapping("/{key}/exams")
    public ApiResponse<PhysicalExamReport> addExam(@PathVariable String key,
                                                    @RequestBody PhysicalExamReport body) {
        return ApiResponse.ok(service.addExam(key, body));
    }

    @DeleteMapping("/exams/{id}")
    public ApiResponse<Void> deleteExam(@PathVariable Long id) {
        service.deleteExam(id);
        return ApiResponse.ok(null);
    }

    // ── Task ──────────────────────────────────────────────────────────────────

    @PatchMapping("/tasks/{id}")
    public ApiResponse<ProfileTask> updateTask(@PathVariable Long id,
                                                @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.updateTask(id, body));
    }

    // ── Annual insurance stats ─────────────────────────────────────────────────

    @PostMapping("/{key}/annual-stats")
    public ApiResponse<AnnualInsuranceStat> saveAnnualStat(@PathVariable String key,
                                                             @RequestBody AnnualInsuranceStat body) {
        return ApiResponse.ok(service.saveAnnualStat(key, body));
    }

    @DeleteMapping("/annual-stats/{id}")
    public ApiResponse<Void> deleteAnnualStat(@PathVariable Long id) {
        service.deleteAnnualStat(id);
        return ApiResponse.ok(null);
    }
}
