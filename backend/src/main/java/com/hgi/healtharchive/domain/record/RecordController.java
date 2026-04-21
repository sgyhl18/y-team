package com.hgi.healtharchive.domain.record;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/records")
@RequiredArgsConstructor
public class RecordController {

    private final RecordService recordService;

    @GetMapping("/{key}/medical")
    public ApiResponse<Map<String, Object>> medical(
            @PathVariable String key,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ApiResponse.ok(recordService.getMedicalRecords(key, page, size));
    }

    @GetMapping("/{key}/ltc")
    public ApiResponse<Map<String, Object>> ltc(
            @PathVariable String key,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ApiResponse.ok(recordService.getLtcRecords(key, page, size));
    }

    @GetMapping("/{key}/exams")
    public ApiResponse<Map<String, Object>> exams(
            @PathVariable String key,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ApiResponse.ok(recordService.getExamReports(key, page, size));
    }
}
