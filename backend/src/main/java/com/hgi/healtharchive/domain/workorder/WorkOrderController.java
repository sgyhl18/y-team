package com.hgi.healtharchive.domain.workorder;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/workorders")
@RequiredArgsConstructor
public class WorkOrderController {

    private final WorkOrderService workOrderService;

    @PostMapping("/{key}")
    public ApiResponse<WorkOrderDto> submit(@PathVariable String key,
                                            @RequestBody WorkOrderRequest request) {
        return ApiResponse.ok(workOrderService.submit(key, request));
    }

    @GetMapping("/{key}")
    public ApiResponse<List<WorkOrderDto>> list(@PathVariable String key) {
        return ApiResponse.ok(workOrderService.getByPersona(key));
    }
}
