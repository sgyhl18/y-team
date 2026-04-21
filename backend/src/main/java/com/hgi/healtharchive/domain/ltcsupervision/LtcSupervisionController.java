package com.hgi.healtharchive.domain.ltcsupervision;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * 监督任务 API。
 */
@RestController
@RequestMapping("/ltc/supervision/tasks")
@RequiredArgsConstructor
public class LtcSupervisionController {

    /** 监督服务。 */
    private final LtcSupervisionService supervisionService;

    /**
     * 管理岗创建指派任务。
     */
    @PostMapping
    public ApiResponse<LtcSupervisionTask> create(@RequestBody Map<String, String> body, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SUPERVISOR, LtcRole.ROLE_LTC_SYS_ADMIN);
        return ApiResponse.ok(supervisionService.createTask(
                body.get("archiveNo"),
                body.get("personaKey"),
                body.get("patientName"),
                body.get("specialistKey"),
                scope.getUserKey()));
    }

    /**
     * 任务列表。
     */
    @GetMapping
    public ApiResponse<Page<LtcSupervisionTask>> list(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        return ApiResponse.ok(supervisionService.listTasks(
                LtcAuthScope.from(auth), status, PageRequest.of(page, Math.min(size, 100))));
    }

    /**
     * 专员接收。
     */
    @PatchMapping("/{id}/accept")
    public ApiResponse<LtcSupervisionTask> accept(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST);
        return ApiResponse.ok(supervisionService.acceptTask(id, scope.getUserKey()));
    }

    /**
     * 开始监督。
     */
    @PatchMapping("/{id}/start")
    public ApiResponse<LtcSupervisionTask> start(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST);
        return ApiResponse.ok(supervisionService.startTask(id, scope.getUserKey()));
    }

    /**
     * 提交监督记录。
     */
    @PostMapping("/{id}/records")
    public ApiResponse<LtcSupervisionRecord> submitRecord(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST);
        return ApiResponse.ok(supervisionService.submitRecord(
                id,
                body.get("formType"),
                body.get("formDataJson"),
                body.get("signatureUrl"),
                scope.getUserKey()));
    }

    /**
     * 查看监督记录。
     */
    @GetMapping("/{id}/records")
    public ApiResponse<List<LtcSupervisionRecord>> records(@PathVariable Long id, Authentication auth) {
        LtcAuthScope.from(auth);
        return ApiResponse.ok(supervisionService.listRecords(id));
    }

    /**
     * 生成报告。
     */
    @PostMapping("/{id}/report")
    public ApiResponse<LtcSupervisionReport> generateReport(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_SUPERVISOR);
        return ApiResponse.ok(supervisionService.generateReport(
                id,
                body.get("issuesJson"),
                body.get("videoRefIds"),
                scope.getUserKey()));
    }

    /**
     * 完成任务。
     */
    @PatchMapping("/{id}/complete")
    public ApiResponse<LtcSupervisionTask> complete(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST);
        return ApiResponse.ok(supervisionService.completeTask(id, scope.getUserKey()));
    }
}
