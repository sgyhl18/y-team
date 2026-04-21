package com.hgi.healtharchive.domain.med;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.workorder.WorkOrderDto;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/med")
@RequiredArgsConstructor
public class AdminMedCenterController {

    private final AdminMedCenterService service;

    @GetMapping("/contracts")
    public ApiResponse<List<MedContractDto>> contracts() {
        return ApiResponse.ok(service.getContracts());
    }

    @GetMapping("/chronic")
    public ApiResponse<List<MedChronicPatientDto>> chronic() {
        return ApiResponse.ok(service.getChronicPatients());
    }

    @GetMapping("/workorders")
    public ApiResponse<List<WorkOrderDto>> workorders(
            @RequestParam(required = false) String type) {
        return ApiResponse.ok(service.getMedWorkOrders(type));
    }

    @GetMapping("/caregap/summary")
    public ApiResponse<CareGapSummaryDto> careGapSummary() {
        return ApiResponse.ok(service.getCareGapSummary());
    }

    @GetMapping("/caregap/instances")
    public ApiResponse<List<CareGapInstanceDto>> careGapInstances(
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(service.getCareGapInstances(status));
    }

    @GetMapping("/kpi/teams")
    public ApiResponse<List<MedKpiTeamStatDto>> kpiTeams() {
        return ApiResponse.ok(service.getKpiTeams());
    }

    @GetMapping("/rules")
    public ApiResponse<List<MedRuleDto>> rules() {
        return ApiResponse.ok(service.getRules());
    }
}
