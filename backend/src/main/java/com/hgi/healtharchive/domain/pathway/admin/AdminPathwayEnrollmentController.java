package com.hgi.healtharchive.domain.pathway.admin;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.common.PageUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

/**
 * S5 补缺 B · pathway_enrollment 管理员横向管理端点。
 *
 * <p>芹芹 2026-04-20 指令:原来 admin 只有 DiseaseQueuePage 管专病 rulebook
 * (配置),没有 pathway_enrollment 实例全量视图。本 Controller 填这个缺口。
 */
@RestController
@RequestMapping("/admin/pathway-enrollments")
@RequiredArgsConstructor
public class AdminPathwayEnrollmentController {

    private final AdminPathwayEnrollmentService service;

    /**
     * 全量分页查询 pathway_enrollment 实例。
     * 支持过滤:personaKey / pathwayCode / status / currentStageCode。
     * 默认按 lastEvaluatedAt desc 排序(最近评估优先)。
     */
    @GetMapping
    public ApiResponse<Page<AdminPathwayEnrollmentDto>> list(
            @RequestParam(required = false) String personaKey,
            @RequestParam(required = false) String pathwayCode,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String currentStageCode,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.search(
                personaKey, pathwayCode, status, currentStageCode,
                PageUtil.of(page, size, "lastEvaluatedAt", Sort.Direction.DESC)));
    }
}
