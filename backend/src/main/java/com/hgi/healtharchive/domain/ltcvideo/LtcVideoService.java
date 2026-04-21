package com.hgi.healtharchive.domain.ltcvideo;

import com.hgi.healtharchive.domain.ltcarchive.LtcArchiveService;
import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcDocType;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import com.hgi.healtharchive.domain.ltcshared.ObjectStorageGateway;
import com.hgi.healtharchive.domain.ltcshared.VideoGateway;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayInputStream;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 视频核心服务：创建会话 → 加入 → 标注 → 结束 → 归档 → 回放。
 */
@Service
@RequiredArgsConstructor
public class LtcVideoService {

    /** 视频会话仓储。 */
    private final LtcVideoSessionRepository sessionRepository;
    /** 视频标注仓储。 */
    private final LtcVideoAnnotationRepository annotationRepository;
    /** 视频下载日志仓储。 */
    private final LtcVideoDownloadLogRepository downloadLogRepository;
    /** 视频接入网关。 */
    private final VideoGateway videoGateway;
    /** 对象存储网关。 */
    private final ObjectStorageGateway objectStorage;
    /** 档案服务。 */
    private final LtcArchiveService archiveService;

    /**
     * 创建视频会话（Phase 2: 创建即 LIVE）。
     */
    @Transactional
    public LtcVideoSession createSession(String archiveNo, String assessorKey,
                                         String specialistKey, String orgKey) {
        String sessionCode = "VID-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
        String roomId = videoGateway.createRoom(sessionCode);

        LtcVideoSession session = new LtcVideoSession();
        session.setSessionCode(sessionCode);
        session.setArchiveNo(archiveNo);
        session.setAssessorKey(assessorKey);
        session.setSpecialistKey(specialistKey);
        session.setOrgKey(orgKey);
        session.start(roomId);
        session.setCreatedAt(LocalDateTime.now());
        session.setUpdatedAt(LocalDateTime.now());
        session = sessionRepository.save(session);

        if (archiveNo != null && !archiveNo.isBlank()) {
            archiveService.recordEvent(
                    archiveService.getArchiveIdByNo(archiveNo),
                    "VIDEO_STARTED",
                    "{\"sessionId\":" + session.getId() + "}",
                    specialistKey,
                    null);
        }
        return session;
    }

    /**
     * 加入视频房间。
     */
    public Map<String, String> joinSession(Long sessionId, String userKey) {
        LtcVideoSession session = getSession(sessionId);
        if (!"LIVE".equals(session.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "会话未在直播中");
        }
        String token = videoGateway.generateJoinToken(session.getRoomId(), userKey);
        return Map.of("roomId", session.getRoomId(), "joinToken", token);
    }

    /**
     * 结束视频。
     */
    @Transactional
    public LtcVideoSession endSession(Long sessionId, String operatorKey) {
        LtcVideoSession session = getSession(sessionId);
        session.end();
        videoGateway.closeRoom(session.getRoomId());

        String recordingKey = "recordings/" + session.getSessionCode() + ".mp4";
        objectStorage.upload(session.getStorageBucket(), recordingKey, new ByteArrayInputStream(new byte[0]), 0);
        session.archive(recordingKey);
        session = sessionRepository.save(session);

        if (session.getArchiveNo() != null && !session.getArchiveNo().isBlank()) {
            Long archiveId = archiveService.getArchiveIdByNo(session.getArchiveNo());
            archiveService.collectDocument(
                    archiveId,
                    LtcDocType.SUPERVISION_FORM,
                    "视频录制 - " + session.getSessionCode(),
                    session.getId(),
                    "ltc_video_session",
                    recordingKey,
                    false,
                    operatorKey);
            archiveService.recordEvent(archiveId, "VIDEO_ARCHIVED",
                    "{\"sessionId\":" + session.getId() + "}", operatorKey, null);
        }
        return session;
    }

    /**
     * 添加标注。
     */
    @Transactional
    public LtcVideoAnnotation addAnnotation(Long sessionId, Long timestampMs,
                                            String content, String category,
                                            String annotatedBy) {
        getSession(sessionId);
        LtcVideoAnnotation annotation = new LtcVideoAnnotation();
        annotation.setSessionId(sessionId);
        annotation.setTimestampMs(timestampMs);
        annotation.setContent(content);
        annotation.setCategory(category != null ? category : "NOTE");
        annotation.setAnnotatedBy(annotatedBy);
        annotation.setCreatedAt(LocalDateTime.now());
        return annotationRepository.save(annotation);
    }

    /**
     * 获取标注列表。
     */
    public List<LtcVideoAnnotation> listAnnotations(Long sessionId) {
        getSession(sessionId);
        return annotationRepository.findBySessionIdOrderByTimestampMs(sessionId);
    }

    /**
     * 获取当前直播会话。
     */
    public List<LtcVideoSession> getLiveSessions() {
        return sessionRepository.findByStatus("LIVE");
    }

    /**
     * 历史检索（分页）。
     */
    public Page<LtcVideoSession> listSessions(LtcAuthScope scope, Pageable pageable) {
        if (scope.isInstitutionUser()) {
            scope.requireOrgKey();
            return sessionRepository.findByOrgKey(scope.getOrgKey(), pageable);
        }
        if (scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST)) {
            return sessionRepository.findBySpecialistKey(scope.getUserKey(), pageable);
        }
        scope.requireGlobalRole();
        return sessionRepository.findAll(pageable);
    }

    /**
     * 获取回放 URL。
     */
    public Map<String, Object> getPlaybackUrl(Long sessionId) {
        LtcVideoSession session = getSession(sessionId);
        if (session.getRecordingKey() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "录制文件不存在");
        }
        String url = objectStorage.generatePresignedUrl(
                session.getStorageBucket(), session.getRecordingKey(), Duration.ofHours(2));
        return Map.of(
                "url", url,
                "durationSeconds", session.getDurationSeconds() != null ? session.getDurationSeconds() : 0);
    }

    /**
     * 记录下载日志。
     */
    @Transactional
    public void logDownload(Long sessionId, String downloadedBy, String purpose, String ipAddress) {
        getSession(sessionId);
        LtcVideoDownloadLog log = new LtcVideoDownloadLog();
        log.setSessionId(sessionId);
        log.setDownloadedBy(downloadedBy);
        log.setDownloadPurpose(purpose);
        log.setIpAddress(ipAddress);
        log.setCreatedAt(LocalDateTime.now());
        downloadLogRepository.save(log);
    }

    private LtcVideoSession getSession(Long sessionId) {
        return sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "视频会话不存在"));
    }
}
