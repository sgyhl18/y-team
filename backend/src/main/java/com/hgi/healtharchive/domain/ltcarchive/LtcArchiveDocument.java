package com.hgi.healtharchive.domain.ltcarchive;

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
 * 档案文档（归集的各类业务文件）。
 */
@Entity
@Table(name = "ltc_archive_document")
@Data
@NoArgsConstructor
public class LtcArchiveDocument {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属档案ID。 */
    @Column(name = "archive_id", nullable = false)
    private Long archiveId;

    /** LtcDocType 枚举值。 */
    @Column(name = "doc_type", nullable = false, length = 30)
    private String docType;

    /** 文档标题。 */
    @Column(name = "doc_title", length = 200)
    private String docTitle;

    /** 来源记录ID（可选）。 */
    @Column(name = "doc_ref_id")
    private Long docRefId;

    /** 来源表名（可选）。 */
    @Column(name = "doc_ref_table", length = 64)
    private String docRefTable;

    /** 对象存储键。 */
    @Column(name = "storage_key", length = 256)
    private String storageKey;

    /** 是否扫描件。 */
    @Column(name = "is_scan", nullable = false)
    private Boolean isScan = false;

    /** 上传人标识。 */
    @Column(name = "uploaded_by", length = 64)
    private String uploadedBy;

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
