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
 * 监督记录（基本情况表 / 现场监督表）。
 */
@Entity
@Table(name = "ltc_supervision_record")
@Data
@NoArgsConstructor
public class LtcSupervisionRecord {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属任务ID。 */
    @Column(name = "task_id", nullable = false)
    private Long taskId;

    /** 表单类型: BASIC_FORM / SUPERVISION_FORM。 */
    @Column(name = "form_type", nullable = false, length = 30)
    private String formType;

    /** 表单数据JSON。 */
    @Column(name = "form_data_json", nullable = false, columnDefinition = "TEXT")
    private String formDataJson;

    /** 签名文件URL。 */
    @Column(name = "signature_url", length = 256)
    private String signatureUrl;

    /** 提交人标识。 */
    @Column(name = "submitted_by", nullable = false, length = 64)
    private String submittedBy;

    /** 提交时间。 */
    @Column(name = "submitted_at", nullable = false)
    private LocalDateTime submittedAt;

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
