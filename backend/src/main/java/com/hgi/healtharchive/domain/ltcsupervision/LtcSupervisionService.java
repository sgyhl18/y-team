package com.hgi.healtharchive.domain.ltcsupervision;

import com.hgi.healtharchive.domain.ltcarchive.LtcArchiveService;
import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcDocType;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import com.hgi.healtharchive.domain.ltcshared.ObjectStorageGateway;
import lombok.RequiredArgsConstructor;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 监督任务核心服务：指派 → 接收 → 开始 → 提交记录 → 生成报告 → 完成。
 */
@Service
@RequiredArgsConstructor
public class LtcSupervisionService {

    /** 任务仓储。 */
    private final LtcSupervisionTaskRepository taskRepository;
    /** 记录仓储。 */
    private final LtcSupervisionRecordRepository recordRepository;
    /** 报告仓储。 */
    private final LtcSupervisionReportRepository reportRepository;
    /** 档案服务。 */
    private final LtcArchiveService archiveService;
    /** 对象存储网关。 */
    private final ObjectStorageGateway objectStorage;

    /**
     * 管理岗创建指派任务。
     */
    @Transactional
    public LtcSupervisionTask createTask(String archiveNo, String personaKey,
                                         String patientName, String specialistKey,
                                         String supervisorKey) {
        LtcSupervisionTask task = new LtcSupervisionTask();
        task.setArchiveNo(archiveNo);
        task.setPersonaKey(personaKey);
        task.setPatientName(patientName);
        task.setSpecialistKey(specialistKey);
        task.setSupervisorKey(supervisorKey);
        task.setAssignedAt(LocalDateTime.now());
        task.setCreatedAt(LocalDateTime.now());
        task.setUpdatedAt(LocalDateTime.now());
        task = taskRepository.save(task);

        archiveService.recordEvent(findArchiveId(archiveNo), "TASK_ASSIGNED",
                "{\"taskId\":" + task.getId() + ",\"specialist\":\"" + specialistKey + "\"}",
                supervisorKey, null);
        return task;
    }

    /**
     * 专员接收任务。
     */
    @Transactional
    public LtcSupervisionTask acceptTask(Long taskId, String specialistKey) {
        LtcSupervisionTask task = getTask(taskId);
        verifySpecialist(task, specialistKey);
        task.accept();
        task = taskRepository.save(task);

        archiveService.recordEvent(findArchiveId(task.getArchiveNo()), "TASK_ACCEPTED",
                "{\"taskId\":" + taskId + "}", specialistKey, null);
        return task;
    }

    /**
     * 开始监督。
     */
    @Transactional
    public LtcSupervisionTask startTask(Long taskId, String specialistKey) {
        LtcSupervisionTask task = getTask(taskId);
        verifySpecialist(task, specialistKey);
        task.start();
        task = taskRepository.save(task);

        archiveService.recordEvent(findArchiveId(task.getArchiveNo()), "TASK_STARTED",
                "{\"taskId\":" + taskId + "}", specialistKey, null);
        return task;
    }

    /**
     * 提交监督记录。
     */
    @Transactional
    public LtcSupervisionRecord submitRecord(Long taskId, String formType,
                                             String formDataJson, String signatureUrl,
                                             String submittedBy) {
        LtcSupervisionTask task = getTask(taskId);
        verifySpecialist(task, submittedBy);
        if (!"IN_PROGRESS".equals(task.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "任务未在进行中");
        }

        LtcSupervisionRecord record = new LtcSupervisionRecord();
        record.setTaskId(taskId);
        record.setFormType(formType);
        record.setFormDataJson(formDataJson);
        record.setSignatureUrl(signatureUrl);
        record.setSubmittedBy(submittedBy);
        record.setSubmittedAt(LocalDateTime.now());
        record.setCreatedAt(LocalDateTime.now());
        record = recordRepository.save(record);

        LtcDocType docType = "BASIC_FORM".equals(formType)
                ? LtcDocType.BASIC_FORM : LtcDocType.SUPERVISION_FORM;
        archiveService.collectDocument(
                findArchiveId(task.getArchiveNo()),
                docType,
                formType + " - 任务#" + taskId,
                record.getId(),
                "ltc_supervision_record",
                null,
                false,
                submittedBy);
        return record;
    }

    /**
     * 生成监督报告（PDF）。
     */
    @Transactional
    public LtcSupervisionReport generateReport(Long taskId, String issuesJson,
                                               String videoRefIds, String generatedBy) {
        LtcSupervisionTask task = getTask(taskId);
        List<LtcSupervisionRecord> records = recordRepository.findByTaskId(taskId);

        String pdfKey = "reports/supervision-" + taskId + "-" + System.currentTimeMillis() + ".pdf";
        byte[] pdfBytes = generatePdfBytes(task, records, issuesJson);
        objectStorage.upload("ltc-archive", pdfKey, new ByteArrayInputStream(pdfBytes), pdfBytes.length);

        LtcSupervisionReport report = reportRepository.findByTaskId(taskId).orElseGet(LtcSupervisionReport::new);
        report.setTaskId(taskId);
        report.setArchiveNo(task.getArchiveNo());
        report.setReportPdfKey(pdfKey);
        report.setIssuesJson(issuesJson);
        report.setVideoRefIds(videoRefIds);
        report.setGeneratedAt(LocalDateTime.now());
        report.setGeneratedBy(generatedBy);
        report.setCreatedAt(report.getCreatedAt() != null ? report.getCreatedAt() : LocalDateTime.now());
        report = reportRepository.save(report);

        archiveService.collectDocument(
                findArchiveId(task.getArchiveNo()),
                LtcDocType.INSPECTION_RESULT,
                "监督报告 - 任务#" + taskId,
                report.getId(),
                "ltc_supervision_report",
                pdfKey,
                false,
                generatedBy);

        archiveService.recordEvent(findArchiveId(task.getArchiveNo()), "REPORT_GENERATED",
                "{\"taskId\":" + taskId + "}", generatedBy, null);
        return report;
    }

    /**
     * 完成任务。
     */
    @Transactional
    public LtcSupervisionTask completeTask(Long taskId, String specialistKey) {
        LtcSupervisionTask task = getTask(taskId);
        verifySpecialist(task, specialistKey);
        task.complete();
        task = taskRepository.save(task);

        archiveService.recordEvent(findArchiveId(task.getArchiveNo()), "TASK_COMPLETED",
                "{\"taskId\":" + taskId + "}", specialistKey, null);
        return task;
    }

    /**
     * 查询任务列表。
     */
    public Page<LtcSupervisionTask> listTasks(LtcAuthScope scope, String status, Pageable pageable) {
        if (scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST)) {
            if (status != null && !status.isBlank()) {
                return taskRepository.findBySpecialistKeyAndStatus(scope.getUserKey(), status, pageable);
            }
            return taskRepository.findBySpecialistKey(scope.getUserKey(), pageable);
        }
        scope.requireGlobalRole();
        return taskRepository.findAll(pageable);
    }

    /**
     * 查询任务监督记录。
     */
    public List<LtcSupervisionRecord> listRecords(Long taskId) {
        getTask(taskId);
        return recordRepository.findByTaskId(taskId);
    }

    private LtcSupervisionTask getTask(Long taskId) {
        return taskRepository.findById(taskId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "任务不存在"));
    }

    private void verifySpecialist(LtcSupervisionTask task, String specialistKey) {
        if (!task.getSpecialistKey().equals(specialistKey)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "非本人负责的任务");
        }
    }

    private Long findArchiveId(String archiveNo) {
        return archiveService.getArchiveIdByNo(archiveNo);
    }

    private byte[] generatePdfBytes(LtcSupervisionTask task,
                                    List<LtcSupervisionRecord> records,
                                    String issuesJson) {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD), 14);
                cs.newLineAtOffset(50, 750);
                cs.showText("Supervision Report - Task #" + task.getId());
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 10);
                cs.newLineAtOffset(0, -20);
                cs.showText("Archive: " + task.getArchiveNo());
                cs.newLineAtOffset(0, -15);
                cs.showText("Patient Key: " + task.getPersonaKey());
                cs.newLineAtOffset(0, -15);
                cs.showText("Specialist: " + task.getSpecialistKey());
                cs.newLineAtOffset(0, -15);
                cs.showText("Records: " + records.size());
                cs.newLineAtOffset(0, -15);
                cs.showText("Status: " + task.getStatus());
                cs.newLineAtOffset(0, -15);
                cs.showText("Issues JSON: " + (issuesJson == null ? "[]" : abbreviate(issuesJson, 80)));
                cs.endText();
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            doc.save(baos);
            return baos.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("PDF generation failed", e);
        }
    }

    private String abbreviate(String value, int maxLen) {
        if (value.length() <= maxLen) {
            return value;
        }
        return value.substring(0, maxLen);
    }
}
