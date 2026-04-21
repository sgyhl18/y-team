package com.hgi.healtharchive.domain.ltcarchive;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcDocType;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.Map;

/**
 * 档案 API。
 */
@RestController
@RequestMapping("/ltc/archives")
@RequiredArgsConstructor
public class LtcArchiveController {

    /** 档案服务。 */
    private final LtcArchiveService archiveService;

    /**
     * 创建档案（专员/管理岗/管理员）。
     */
    @PostMapping
    public ApiResponse<LtcArchive> create(@RequestBody Map<String, String> body, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_SUPERVISOR, LtcRole.ROLE_LTC_SYS_ADMIN);
        LtcArchive archive = archiveService.createArchive(
                body.get("personaKey"),
                body.get("patientName"),
                body.get("idCardMasked"),
                scope.getUserKey());
        return ApiResponse.ok(archive);
    }

    /**
     * 列表查询（分页）。
     */
    @GetMapping
    public ApiResponse<Page<LtcArchive>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        if (scope.isInstitutionUser()) {
            scope.requireOrgKey();
            return ApiResponse.ok(Page.empty());
        }
        return ApiResponse.ok(archiveService.listArchives(scope, PageRequest.of(page, Math.min(size, 100))));
    }

    /**
     * 详情查看。
     */
    @GetMapping("/{archiveNo}")
    public ApiResponse<LtcArchive> detail(@PathVariable String archiveNo, Authentication auth) {
        return ApiResponse.ok(archiveService.getDetail(archiveNo, LtcAuthScope.from(auth)));
    }

    /**
     * 文档列表。
     */
    @GetMapping("/{archiveNo}/documents")
    public ApiResponse<Page<LtcArchiveDocument>> documents(
            @PathVariable String archiveNo,
            @RequestParam(required = false) String docType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        if (scope.isInstitutionUser()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "机构角色不可直查档案文档");
        }
        LtcArchive archive = archiveService.getDetail(archiveNo, scope);
        return ApiResponse.ok(archiveService.listDocuments(
                archive.getId(),
                docType,
                PageRequest.of(page, Math.min(size, 100))));
    }

    /**
     * 手动上传扫描件。
     */
    @PostMapping("/{archiveNo}/documents/upload")
    public ApiResponse<LtcArchiveDocument> upload(
            @PathVariable String archiveNo,
            @RequestParam("file") MultipartFile file,
            @RequestParam("docType") String docType,
            @RequestParam(value = "title", required = false) String title,
            Authentication auth) throws IOException {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        if (scope.isInstitutionUser()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "机构角色不可上传档案文件");
        }
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_SUPERVISOR, LtcRole.ROLE_LTC_SYS_ADMIN);
        LtcArchive archive = archiveService.getDetail(archiveNo, scope);
        LtcArchiveDocument doc = archiveService.uploadScan(
                archive.getId(),
                LtcDocType.valueOf(docType),
                title != null ? title : file.getOriginalFilename(),
                file.getInputStream(),
                file.getSize(),
                scope.getUserKey());
        return ApiResponse.ok(doc);
    }

    /**
     * 审计日志（仅 SUPERVISOR / SYS_ADMIN）。
     */
    @GetMapping("/{archiveNo}/events")
    public ApiResponse<Page<LtcArchiveEvent>> events(
            @PathVariable String archiveNo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SUPERVISOR, LtcRole.ROLE_LTC_SYS_ADMIN);
        LtcArchive archive = archiveService.getDetail(archiveNo, scope);
        return ApiResponse.ok(archiveService.listEvents(archive.getId(), PageRequest.of(page, Math.min(size, 100))));
    }
}
