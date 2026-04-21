package com.hgi.healtharchive.domain.ltcvideo;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import jakarta.servlet.http.HttpServletRequest;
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
 * 视频 API。
 */
@RestController
@RequestMapping("/ltc/video/sessions")
@RequiredArgsConstructor
public class LtcVideoController {

    /** 视频服务。 */
    private final LtcVideoService videoService;

    /**
     * 发起视频。
     */
    @PostMapping
    public ApiResponse<LtcVideoSession> create(@RequestBody Map<String, String> body, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_ASSESSOR);
        return ApiResponse.ok(videoService.createSession(
                body.get("archiveNo"),
                body.getOrDefault("assessorKey", scope.getUserKey()),
                scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST) ? scope.getUserKey() : body.get("specialistKey"),
                scope.getOrgKey()));
    }

    /**
     * 加入房间。
     */
    @PostMapping("/{id}/join")
    public ApiResponse<Map<String, String>> join(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok(videoService.joinSession(id, LtcAuthScope.from(auth).getUserKey()));
    }

    /**
     * 当前直播。
     */
    @GetMapping(params = "status=LIVE")
    public ApiResponse<List<LtcVideoSession>> live(Authentication auth) {
        LtcAuthScope.from(auth);
        return ApiResponse.ok(videoService.getLiveSessions());
    }

    /**
     * 历史检索。
     */
    @GetMapping
    public ApiResponse<Page<LtcVideoSession>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        return ApiResponse.ok(videoService.listSessions(
                LtcAuthScope.from(auth), PageRequest.of(page, Math.min(size, 100))));
    }

    /**
     * 添加标注。
     */
    @PostMapping("/{id}/annotations")
    public ApiResponse<LtcVideoAnnotation> annotate(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_SUPERVISOR);
        return ApiResponse.ok(videoService.addAnnotation(
                id,
                ((Number) body.get("timestampMs")).longValue(),
                (String) body.get("content"),
                (String) body.get("category"),
                scope.getUserKey()));
    }

    /**
     * 标注列表。
     */
    @GetMapping("/{id}/annotations")
    public ApiResponse<List<LtcVideoAnnotation>> annotations(@PathVariable Long id, Authentication auth) {
        LtcAuthScope.from(auth);
        return ApiResponse.ok(videoService.listAnnotations(id));
    }

    /**
     * 结束视频。
     */
    @PatchMapping("/{id}/end")
    public ApiResponse<LtcVideoSession> end(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_ASSESSOR);
        return ApiResponse.ok(videoService.endSession(id, scope.getUserKey()));
    }

    /**
     * 回放地址。
     */
    @GetMapping("/{id}/playback-url")
    public ApiResponse<Map<String, Object>> playbackUrl(@PathVariable Long id, Authentication auth) {
        LtcAuthScope.from(auth);
        return ApiResponse.ok(videoService.getPlaybackUrl(id));
    }

    /**
     * 申请下载。
     */
    @PostMapping("/{id}/request-download")
    public ApiResponse<Map<String, Object>> requestDownload(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            HttpServletRequest request,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        videoService.logDownload(
                id,
                scope.getUserKey(),
                body != null ? body.get("purpose") : null,
                request.getRemoteAddr());
        return ApiResponse.ok(videoService.getPlaybackUrl(id));
    }
}
