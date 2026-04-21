package com.hgi.healtharchive.domain.health;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.caregap.CareGapInstanceDto;
import com.hgi.healtharchive.domain.disease.AdminDiseaseService;
import com.hgi.healtharchive.domain.followup.AppMessage;
import com.hgi.healtharchive.domain.followup.AppMessageService;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/health")
@RequiredArgsConstructor
public class HealthController {

    private final HealthService healthService;
    private final AdminDiseaseService diseaseService;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final PeerRankService peerRankService;
    private final EmergencyContactService emergencyContactService;
    private final AppMessageService appMessageService;

    @GetMapping("/{key}/analysis")
    public ApiResponse<Map<String, Object>> analysis(@PathVariable String key) {
        return ApiResponse.ok(healthService.getAnalysis(key));
    }

    @GetMapping("/{key}/vitals/{metric}")
    public ApiResponse<List<VitalMeasurement>> vitals(@PathVariable String key, @PathVariable String metric) {
        return ApiResponse.ok(healthService.getVitals(key, metric));
    }

    @GetMapping("/{key}/annual-bill")
    public ApiResponse<Map<String, Object>> annualBill(@PathVariable String key,
                                                       @RequestParam(defaultValue = "2025") Integer year) {
        return ApiResponse.ok(healthService.getAnnualBill(key, year));
    }

    @GetMapping("/{key}/inbody")
    public ApiResponse<List<Map<String, Object>>> inbody(@PathVariable String key) {
        return ApiResponse.ok(healthService.getInbodyResults(key));
    }

    @GetMapping("/{key}/lab-reports")
    public ApiResponse<List<Map<String, Object>>> labReports(@PathVariable String key) {
        return ApiResponse.ok(healthService.getLabReports(key));
    }

    @PostMapping("/{key}/vitals")
    public ApiResponse<VitalMeasurement> recordVital(@PathVariable String key,
                                                      @RequestBody VitalMeasurement measurement) {
        return ApiResponse.ok(healthService.recordVital(key, measurement));
    }

    @GetMapping("/{key}/management-tasks")
    public ApiResponse<List<ProfileTask>> managementTasks(@PathVariable String key) {
        return ApiResponse.ok(healthService.getManagementTasks(key));
    }

    @GetMapping("/{key}/score-explain")
    public ApiResponse<Map<String, Object>> scoreExplain(@PathVariable String key) {
        return ApiResponse.ok(healthService.getScoreExplain(key));
    }

    @GetMapping("/{key}/milestone-progress")
    public ApiResponse<List<Map<String, Object>>> milestoneProgress(@PathVariable String key) {
        return ApiResponse.ok(diseaseService.getMilestoneProgress(key));
    }

    @GetMapping("/{key}/disease-pathway")
    public ApiResponse<List<Map<String, Object>>> diseasePathway(@PathVariable String key) {
        return ApiResponse.ok(healthService.getDiseasePathway(key));
    }

    @PostMapping("/{key}/milestone-progress/{stepId}")
    public ApiResponse<Void> completeMilestoneStep(@PathVariable String key, @PathVariable String stepId) {
        diseaseService.completeMilestoneStep(key, stepId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/{key}/benefits")
    public ApiResponse<List<Map<String, Object>>> patientBenefits(@PathVariable String key) {
        return ApiResponse.ok(diseaseService.getPatientBenefits(key));
    }

    @GetMapping("/{key}/care-gaps")
    public ApiResponse<List<CareGapInstanceDto>> careGaps(@PathVariable String key) {
        return ApiResponse.ok(
                careGapInstanceRepository.findByPersonaKey(key).stream()
                        .sorted(java.util.Comparator
                                .comparing((com.hgi.healtharchive.domain.med.CareGapInstance inst) -> !"OVERDUE".equals(inst.getStatus()))
                                .thenComparing(com.hgi.healtharchive.domain.med.CareGapInstance::getDueDate,
                                        java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                        .map(CareGapInstanceDto::from)
                        .toList()
        );
    }

    @GetMapping("/{key}/peer-rank")
    public ApiResponse<Map<String, Object>> peerRank(@PathVariable String key) {
        return ApiResponse.ok(peerRankService.getPeerRank(key));
    }

    @GetMapping("/{key}/pdc-score")
    public ApiResponse<Map<String, Object>> pdcScore(@PathVariable String key) {
        return ApiResponse.ok(healthService.getPdcScore(key));
    }

    @GetMapping("/{key}/service-checklist")
    public ApiResponse<Map<String, String>> serviceChecklist(@PathVariable String key) {
        return ApiResponse.ok(healthService.getServiceChecklist(key));
    }

    @GetMapping("/{key}/emergency-contacts")
    public ApiResponse<List<EmergencyContact>> emergencyContacts(@PathVariable String key) {
        return ApiResponse.ok(emergencyContactService.getContacts(key));
    }

    @PutMapping("/{key}/emergency-contacts")
    public ApiResponse<Void> updateEmergencyContacts(@PathVariable String key,
                                                     @RequestBody EmergencyContactsRequest request) {
        emergencyContactService.updateContacts(key, request.contacts());
        return ApiResponse.ok(null);
    }

    @GetMapping("/{key}/messages")
    public ApiResponse<List<AppMessage>> messages(@PathVariable String key,
                                                  @RequestParam(defaultValue = "false") boolean unreadOnly) {
        return ApiResponse.ok(appMessageService.getMessages(key, unreadOnly));
    }

    // 2026-04-17 波 3 第一轮：参保人端 6 接口填空壳，E2E 404→2xx。保障分相关的
    // guarantee / insurance-recommendations 只填最小空壳（personaKey + computedAt +
    // note 标注"计算中"），真实业务数据留给 BUG-07 P 分新引擎专项填充。

    @GetMapping("/{key}/profile")
    public ApiResponse<Map<String, Object>> profile(@PathVariable String key) {
        return ApiResponse.ok(healthService.getEnrolleeProfile(key));
    }

    @GetMapping("/{key}/overview")
    public ApiResponse<Map<String, Object>> overview(@PathVariable String key) {
        return ApiResponse.ok(healthService.getEnrolleeOverview(key));
    }

    @GetMapping("/{key}/referrals")
    public ApiResponse<List<Map<String, Object>>> referrals(@PathVariable String key) {
        return ApiResponse.ok(healthService.getEnrolleeReferrals(key));
    }

    @GetMapping("/{key}/ltc-care-plan")
    public ApiResponse<Map<String, Object>> ltcCarePlan(@PathVariable String key) {
        return ApiResponse.ok(healthService.getEnrolleeLtcCarePlan(key));
    }

    @GetMapping("/{key}/guarantee")
    public ApiResponse<Map<String, Object>> guarantee(@PathVariable String key) {
        return ApiResponse.ok(healthService.getEnrolleeGuarantee(key));
    }

    @GetMapping("/{key}/insurance-recommendations")
    public ApiResponse<Map<String, Object>> insuranceRecommendations(@PathVariable String key) {
        return ApiResponse.ok(healthService.getEnrolleeInsuranceRecs(key));
    }

    @PatchMapping("/{key}/messages/{messageId}/read")
    public ApiResponse<Void> markMessageRead(@PathVariable String key,
                                             @PathVariable String messageId) {
        appMessageService.markRead(key, messageId);
        return ApiResponse.ok(null);
    }

    @PatchMapping("/{key}/service-checklist/{itemId}")
    public ApiResponse<Void> updateServiceChecklist(@PathVariable String key,
                                                    @PathVariable String itemId,
                                                    @RequestBody ChecklistUpdateRequest request) {
        healthService.updateServiceChecklistItem(key, itemId, request.status());
        return ApiResponse.ok(null);
    }

    public record ChecklistUpdateRequest(String status) {}
    public record EmergencyContactsRequest(List<EmergencyContact> contacts) {}
}
