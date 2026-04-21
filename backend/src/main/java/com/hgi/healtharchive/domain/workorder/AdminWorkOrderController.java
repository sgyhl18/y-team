package com.hgi.healtharchive.domain.workorder;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/workorders")
@RequiredArgsConstructor
public class AdminWorkOrderController {

    private final WorkOrderService workOrderService;
    private final WorkorderDelegationService workorderDelegationService;

    @GetMapping
    public ApiResponse<Page<WorkOrderDto>> list(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size,
            @RequestParam(defaultValue = "90d") String dateRange) {
        return ApiResponse.ok(workOrderService.getAll(type, status, page, size, dateRange));
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(
            @RequestParam(defaultValue = "90d") String dateRange) {
        return ApiResponse.ok(workOrderService.getSummary(dateRange));
    }

    @PatchMapping("/{id}/status")
    public ApiResponse<WorkOrderDto> transition(
            @PathVariable Long id,
            @RequestBody TransitionRequest request) {
        return ApiResponse.ok(workOrderService.transition(
                id, request.getStatus(), request.getNote(), request.getOperator()));
    }

    @PatchMapping("/{id}")
    public ApiResponse<WorkOrderDto> patch(
            @PathVariable Long id,
            @RequestBody TransitionRequest request) {
        return ApiResponse.ok(workOrderService.patch(
                id, request.getStatus(), request.getNote(), request.getOperator()));
    }

    @PostMapping("/{id}/delegate")
    public ApiResponse<WorkorderDelegationLog> delegate(
            @PathVariable Long id,
            @RequestBody TransitionRequest request) {
        return ApiResponse.ok(workorderDelegationService.delegate(
                id,
                request.getAssigneeId(),
                request.getMode(),
                request.getNote(),
                request.getOperator()));
    }

    @GetMapping("/{id}/delegation-history")
    public ApiResponse<List<WorkorderDelegationLog>> delegationHistory(@PathVariable Long id) {
        return ApiResponse.ok(workorderDelegationService.getHistory(id));
    }

    @Data
    static class TransitionRequest {
        private String status;
        private String note;
        private String operator;
        private String assigneeId;
        private String mode;
    }
}
