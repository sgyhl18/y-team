package com.hgi.healtharchive.domain.ltcarchive;

import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcDocType;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import com.hgi.healtharchive.domain.ltcshared.ObjectStorageGateway;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.InputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * 天津全周期档案核心服务。
 * 职责：创建档案 + 分配编号（悲观锁） + 文档归集 + 审计事件。
 */
@Service
@RequiredArgsConstructor
public class LtcArchiveService {

    /** 档案仓储。 */
    private final LtcArchiveRepository archiveRepository;
    /** 档案文档仓储。 */
    private final LtcArchiveDocumentRepository documentRepository;
    /** 档案事件仓储。 */
    private final LtcArchiveEventRepository eventRepository;
    /** JDBC 模板，用于序列表原子分配。 */
    private final JdbcTemplate jdbcTemplate;
    /** 对象存储网关。 */
    private final ObjectStorageGateway objectStorage;

    /**
     * 创建档案并分配编号。
     */
    @Transactional
    public LtcArchive createArchive(String personaKey, String patientName,
                                    String idCardMasked, String specialistKey) {
        String archiveNo = allocateArchiveNo(LocalDate.now());

        LtcArchive archive = new LtcArchive();
        archive.setArchiveNo(archiveNo);
        archive.setPersonaKey(personaKey);
        archive.setPatientName(patientName);
        archive.setIdCardMasked(idCardMasked);
        archive.setSpecialistKey(specialistKey);
        archive.setStatus("ACTIVE");
        archive.setCreatedAt(LocalDateTime.now());
        archive.setUpdatedAt(LocalDateTime.now());
        archive = archiveRepository.save(archive);

        recordEvent(archive.getId(), "ARCHIVE_CREATED",
                "{\"archiveNo\":\"" + archiveNo + "\"}", specialistKey, null);
        return archive;
    }

    /**
     * 档案编号分配。
     * 格式: TJ-LTC-YYYYMMDD-NNNN。
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public String allocateArchiveNo(LocalDate date) {
        String dateStr = date.format(DateTimeFormatter.BASIC_ISO_DATE);
        jdbcTemplate.update(
                "INSERT INTO ltc_archive_sequence (seq_date, seq_value) VALUES (?, 1) "
                        + "ON DUPLICATE KEY UPDATE seq_value = seq_value + 1",
                java.sql.Date.valueOf(date));

        Integer seq = jdbcTemplate.query(
                "SELECT seq_value FROM ltc_archive_sequence WHERE seq_date = ? FOR UPDATE",
                rs -> rs.next() ? rs.getInt("seq_value") : null,
                java.sql.Date.valueOf(date));
        if (seq == null) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "档案编号分配失败");
        }
        return "TJ-LTC-" + dateStr + "-" + String.format("%04d", seq);
    }

    /**
     * 按权限获取档案列表。
     */
    public Page<LtcArchive> listArchives(LtcAuthScope scope, Pageable pageable) {
        if (scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST)) {
            return archiveRepository.findBySpecialistKey(scope.getUserKey(), pageable);
        }
        scope.requireGlobalRole();
        return archiveRepository.findAll(pageable);
    }

    /**
     * 按权限获取档案详情。
     */
    public LtcArchive getDetail(String archiveNo, LtcAuthScope scope) {
        if (scope.isInstitutionUser()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "机构角色请通过视频/草案页面间接访问档案");
        }
        LtcArchive archive = archiveRepository.findByArchiveNo(archiveNo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "档案不存在"));
        if (scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST)
                && !archive.getSpecialistKey().equals(scope.getUserKey())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "非本人负责的档案");
        }
        return archive;
    }

    /**
     * 获取档案文档列表。
     */
    public Page<LtcArchiveDocument> listDocuments(Long archiveId, String docType, Pageable pageable) {
        if (docType != null && !docType.isBlank()) {
            return documentRepository.findByArchiveIdAndDocType(archiveId, docType, pageable);
        }
        return documentRepository.findByArchiveId(archiveId, pageable);
    }

    /**
     * 归集文档。
     */
    @Transactional
    public void collectDocument(Long archiveId, LtcDocType docType, String title,
                                Long refId, String refTable, String storageKey,
                                boolean isScan, String uploadedBy) {
        if (refId != null && documentRepository.existsByArchiveIdAndDocTypeAndDocRefId(
                archiveId, docType.name(), refId)) {
            return;
        }
        if (refId == null && storageKey != null
                && documentRepository.existsByArchiveIdAndDocTypeAndStorageKey(
                archiveId, docType.name(), storageKey)) {
            return;
        }

        LtcArchiveDocument doc = new LtcArchiveDocument();
        doc.setArchiveId(archiveId);
        doc.setDocType(docType.name());
        doc.setDocTitle(title);
        doc.setDocRefId(refId);
        doc.setDocRefTable(refTable);
        doc.setStorageKey(storageKey);
        doc.setIsScan(isScan);
        doc.setUploadedBy(uploadedBy);
        doc.setCreatedAt(LocalDateTime.now());
        documentRepository.save(doc);

        recordEvent(archiveId, "DOCUMENT_COLLECTED",
                "{\"docType\":\"" + docType + "\",\"title\":\"" + safeJson(title) + "\"}",
                uploadedBy, null);
    }

    /**
     * 手动上传扫描件。
     */
    @Transactional
    public LtcArchiveDocument uploadScan(Long archiveId, LtcDocType docType,
                                         String title, InputStream content,
                                         long size, String uploadedBy) {
        String storageKey = "archive/" + archiveId + "/" + docType + "-" + System.currentTimeMillis();
        objectStorage.upload("ltc-archive", storageKey, content, size);

        LtcArchiveDocument doc = new LtcArchiveDocument();
        doc.setArchiveId(archiveId);
        doc.setDocType(docType.name());
        doc.setDocTitle(title);
        doc.setStorageKey(storageKey);
        doc.setIsScan(true);
        doc.setUploadedBy(uploadedBy);
        doc.setCreatedAt(LocalDateTime.now());
        doc = documentRepository.save(doc);

        recordEvent(archiveId, "SCAN_UPLOADED",
                "{\"docType\":\"" + docType + "\",\"title\":\"" + safeJson(title) + "\"}",
                uploadedBy, null);
        return doc;
    }

    /**
     * 获取审计事件列表。
     */
    public Page<LtcArchiveEvent> listEvents(Long archiveId, Pageable pageable) {
        return eventRepository.findByArchiveIdOrderByCreatedAtDesc(archiveId, pageable);
    }

    /**
     * 记录审计事件。
     */
    @Transactional
    public void recordEvent(Long archiveId, String eventType, String detail,
                            String operatorKey, String operatorName) {
        LtcArchiveEvent event = new LtcArchiveEvent();
        event.setArchiveId(archiveId);
        event.setEventType(eventType);
        event.setEventDetail(detail);
        event.setOperatorKey(operatorKey != null ? operatorKey : "system");
        event.setOperatorName(operatorName);
        event.setCreatedAt(LocalDateTime.now());
        eventRepository.save(event);
    }

    /**
     * 通过档案编号获取档案ID（供其他包调用）。
     */
    public Long getArchiveIdByNo(String archiveNo) {
        return archiveRepository.findByArchiveNo(archiveNo)
                .map(LtcArchive::getId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "档案不存在: " + archiveNo));
    }

    private String safeJson(String value) {
        return value == null ? "" : value.replace("\"", "\\\"");
    }
}
