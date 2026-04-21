package com.hgi.healtharchive.domain.ltcsupervision;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 监督报告（PDF 生成后存 ObjectStorageGateway）。
 */
@Entity
@Table(name = "ltc_supervision_report")
@Data
@NoArgsConstructor
public class LtcSupervisionReport {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属任务ID。 */
    @Column(name = "task_id", nullable = false)
    private Long taskId;

    /** 关联档案编号。 */
    @Column(name = "archive_no", nullable = false, length = 32)
    private String archiveNo;

    /** 报告PDF存储key。 */
    @Column(name = "report_pdf_key", length = 256)
    private String reportPdfKey;

    /** 问题列表JSON。 */
    @Column(name = "issues_json", columnDefinition = "TEXT")
    private String issuesJson;

    /** 关联视频ID列表。 */
    @Column(name = "video_ref_ids", columnDefinition = "TEXT")
    private String videoRefIds;

    /** 生成时间。 */
    @Column(name = "generated_at", nullable = false)
    private LocalDateTime generatedAt;

    /** 生成人标识。 */
    @Column(name = "generated_by", nullable = false, length = 64)
    private String generatedBy;

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
