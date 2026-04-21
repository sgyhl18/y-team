package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.HashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/admin/team")
@RequiredArgsConstructor
public class AdminTeamController {

    private final DoctorProfileRepository doctorRepo;
    private final FollowupTaskRepository followupTaskRepo;
    private final PharmacistRepository pharmacistRepo;
    private final SupervisingDoctorRepository supervisorRepo;
    private final CareWorkerRepository careWorkerRepo;
    private final TeamCompositionRepository compositionRepo;

    // ─── Doctor Profiles ──────────────────────────────────────────────────────

    @GetMapping("/doctors")
    public ApiResponse<List<Map<String, Object>>> listDoctors() {
        // Count distinct assigned patients per doctor key
        Map<String, Long> patientCount = new HashMap<>();
        followupTaskRepo.findAll().stream()
                .filter(t -> t.getDoctorKey() != null && t.getPatientKey() != null)
                .collect(Collectors.groupingBy(
                        t -> t.getDoctorKey(),
                        Collectors.mapping(t -> t.getPatientKey(), Collectors.toSet())
                ))
                .forEach((dk, patients) -> patientCount.put(dk, (long) patients.size()));

        List<Map<String, Object>> result = doctorRepo.findAll().stream().map(d -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", d.getId());
            m.put("doctorKey", d.getDoctorKey());
            m.put("name", d.getName());
            m.put("phone", d.getPhone());
            m.put("department", d.getDepartment());
            m.put("title", d.getTitle());
            m.put("specialty", d.getSpecialty());
            m.put("serviceArea", d.getServiceArea());
            m.put("bio", d.getBio());
            m.put("active", d.isActive());
            m.put("signedPatientCount", patientCount.getOrDefault(d.getDoctorKey(), 0L));
            m.put("createdAt", d.getCreatedAt() != null ? d.getCreatedAt().toString() : null);
            return m;
        }).collect(Collectors.toList());

        return ApiResponse.ok(result);
    }

    @PostMapping("/doctors")
    public ApiResponse<DoctorProfile> createDoctor(@RequestBody Map<String, Object> body) {
        DoctorProfile d = new DoctorProfile();
        applyBody(d, body);
        d.setCreatedAt(LocalDateTime.now());
        return ApiResponse.ok(doctorRepo.save(d));
    }

    @PutMapping("/doctors/{id}")
    public ApiResponse<DoctorProfile> updateDoctor(@PathVariable Long id,
                                                    @RequestBody Map<String, Object> body) {
        DoctorProfile d = doctorRepo.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Doctor not found: " + id));
        applyBody(d, body);
        return ApiResponse.ok(doctorRepo.save(d));
    }

    @DeleteMapping("/doctors/{id}")
    public ApiResponse<Void> deleteDoctor(@PathVariable Long id) {
        doctorRepo.deleteById(id);
        return ApiResponse.ok(null);
    }

    // ─── Pharmacists ───────────────────────────────────────────────────────

    @GetMapping("/pharmacists")
    public ApiResponse<List<Pharmacist>> listPharmacists() {
        return ApiResponse.ok(pharmacistRepo.findAllByOrderBySortOrderAsc());
    }

    @PostMapping("/pharmacists")
    public ApiResponse<Pharmacist> createPharmacist(@RequestBody Pharmacist body) {
        body.setId(null);
        body.setCreatedAt(LocalDateTime.now());
        return ApiResponse.ok(pharmacistRepo.save(body));
    }

    @PutMapping("/pharmacists/{id}")
    public ApiResponse<Pharmacist> updatePharmacist(@PathVariable Long id, @RequestBody Pharmacist body) {
        return pharmacistRepo.findById(id).map(existing -> {
            existing.setName(body.getName());
            existing.setTitle(body.getTitle());
            existing.setHospital(body.getHospital());
            existing.setSpecialty(body.getSpecialty());
            existing.setPhone(body.getPhone());
            existing.setStatus(body.getStatus());
            existing.setSortOrder(body.getSortOrder());
            return ApiResponse.ok(pharmacistRepo.save(existing));
        }).orElse(ApiResponse.error(404, "Pharmacist not found"));
    }

    @DeleteMapping("/pharmacists/{id}")
    public ApiResponse<Void> deletePharmacist(@PathVariable Long id) {
        pharmacistRepo.deleteById(id);
        return ApiResponse.ok(null);
    }

    // ─── Supervising Doctors ────────────────────────────────────────────────

    @GetMapping("/supervisors")
    public ApiResponse<List<SupervisingDoctor>> listSupervisors() {
        return ApiResponse.ok(supervisorRepo.findAllByOrderBySortOrderAsc());
    }

    @PostMapping("/supervisors")
    public ApiResponse<SupervisingDoctor> createSupervisor(@RequestBody SupervisingDoctor body) {
        body.setId(null);
        body.setCreatedAt(LocalDateTime.now());
        return ApiResponse.ok(supervisorRepo.save(body));
    }

    @PutMapping("/supervisors/{id}")
    public ApiResponse<SupervisingDoctor> updateSupervisor(@PathVariable Long id, @RequestBody SupervisingDoctor body) {
        return supervisorRepo.findById(id).map(existing -> {
            existing.setName(body.getName());
            existing.setTitle(body.getTitle());
            existing.setHospital(body.getHospital());
            existing.setSpecialty(body.getSpecialty());
            existing.setPhone(body.getPhone());
            existing.setStatus(body.getStatus());
            existing.setSortOrder(body.getSortOrder());
            return ApiResponse.ok(supervisorRepo.save(existing));
        }).orElse(ApiResponse.error(404, "Supervisor not found"));
    }

    @DeleteMapping("/supervisors/{id}")
    public ApiResponse<Void> deleteSupervisor(@PathVariable Long id) {
        supervisorRepo.deleteById(id);
        return ApiResponse.ok(null);
    }

    // ─── Care Workers ───────────────────────────────────────────────────────

    @GetMapping("/care-workers")
    public ApiResponse<List<CareWorker>> listCareWorkers() {
        return ApiResponse.ok(careWorkerRepo.findAllByOrderBySortOrderAsc());
    }

    @PostMapping("/care-workers")
    public ApiResponse<CareWorker> createCareWorker(@RequestBody CareWorker body) {
        body.setId(null);
        body.setCreatedAt(LocalDateTime.now());
        return ApiResponse.ok(careWorkerRepo.save(body));
    }

    @PutMapping("/care-workers/{id}")
    public ApiResponse<CareWorker> updateCareWorker(@PathVariable Long id, @RequestBody CareWorker body) {
        return careWorkerRepo.findById(id).map(existing -> {
            existing.setName(body.getName());
            existing.setCertType(body.getCertType());
            existing.setCertLevel(body.getCertLevel());
            existing.setPhone(body.getPhone());
            existing.setStatus(body.getStatus());
            existing.setSortOrder(body.getSortOrder());
            return ApiResponse.ok(careWorkerRepo.save(existing));
        }).orElse(ApiResponse.error(404, "Care worker not found"));
    }

    @DeleteMapping("/care-workers/{id}")
    public ApiResponse<Void> deleteCareWorker(@PathVariable Long id) {
        careWorkerRepo.deleteById(id);
        return ApiResponse.ok(null);
    }

    // ─── Team Compositions ──────────────────────────────────────────────────

    @GetMapping("/compositions")
    public ApiResponse<List<TeamComposition>> listCompositions() {
        return ApiResponse.ok(compositionRepo.findByIsActiveTrue());
    }

    @PostMapping("/compositions")
    public ApiResponse<TeamComposition> createComposition(@RequestBody TeamComposition body) {
        body.setId(null);
        body.setCreatedAt(LocalDateTime.now());
        return ApiResponse.ok(compositionRepo.save(body));
    }

    @PutMapping("/compositions/{id}")
    public ApiResponse<TeamComposition> updateComposition(@PathVariable Long id, @RequestBody TeamComposition body) {
        return compositionRepo.findById(id).map(existing -> {
            existing.setDoctorId(body.getDoctorId());
            existing.setPharmacistId(body.getPharmacistId());
            existing.setCareWorkerId(body.getCareWorkerId());
            existing.setSupervisorId(body.getSupervisorId());
            existing.setIsActive(body.getIsActive());
            return ApiResponse.ok(compositionRepo.save(existing));
        }).orElse(ApiResponse.error(404, "Composition not found"));
    }

    @DeleteMapping("/compositions/{id}")
    public ApiResponse<Void> deleteComposition(@PathVariable Long id) {
        compositionRepo.deleteById(id);
        return ApiResponse.ok(null);
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    private void applyBody(DoctorProfile d, Map<String, Object> body) {
        if (body.containsKey("doctorKey"))  d.setDoctorKey((String) body.get("doctorKey"));
        if (body.containsKey("name"))       d.setName((String) body.get("name"));
        if (body.containsKey("phone"))      d.setPhone((String) body.get("phone"));
        if (body.containsKey("department")) d.setDepartment((String) body.get("department"));
        if (body.containsKey("title"))      d.setTitle((String) body.get("title"));
        if (body.containsKey("specialty"))  d.setSpecialty((String) body.get("specialty"));
        if (body.containsKey("serviceArea")) d.setServiceArea((String) body.get("serviceArea"));
        if (body.containsKey("bio"))        d.setBio((String) body.get("bio"));
        if (body.containsKey("active"))     d.setActive(Boolean.TRUE.equals(body.get("active")));
    }
}
