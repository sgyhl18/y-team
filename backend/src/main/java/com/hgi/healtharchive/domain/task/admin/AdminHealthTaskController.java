package com.hgi.healtharchive.domain.task.admin;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.common.PageUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

/**
 * S5 补缺 A · profile_tasks 管理员横向管理端点。
 *
 * <p>芹芹 2026-04-20 指令:前端参保人端有按天健康任务显示,但 admin 原来
 * 只有"任务模板库"(pathway_health_tasks 配置)没有"任务实例全量视图"。
 * 本 Controller 填这个缺口。
 */
@RestController
@RequestMapping("/admin/health-tasks")
@RequiredArgsConstructor
public class AdminHealthTaskController {

    private final AdminHealthTaskService service;

    /**
     * 全量分页查询 profile_tasks 实例。
     * 支持过滤:personaKey / doctorKey / taskType / completed / displayStatus / sourceType。
     * 默认按 id desc 排序(最新任务优先)。
     */
    @GetMapping
    public ApiResponse<Page<AdminHealthTaskDto>> list(
            @RequestParam(required = false) String personaKey,
            @RequestParam(required = false) String doctorKey,
            @RequestParam(required = false) String taskType,
            @RequestParam(required = false) Boolean completed,
            @RequestParam(required = false) String displayStatus,
            @RequestParam(required = false) String sourceType,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(service.search(
                personaKey, doctorKey, taskType, completed, displayStatus, sourceType,
                PageUtil.of(page, size, "id", Sort.Direction.DESC)));
    }
}
