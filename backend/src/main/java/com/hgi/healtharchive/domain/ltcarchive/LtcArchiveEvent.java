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
 * 档案审计事件（不可修改、只追加）。
 */
@Entity
@Table(name = "ltc_archive_event")
@Data
@NoArgsConstructor
public class LtcArchiveEvent {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属档案ID。 */
    @Column(name = "archive_id", nullable = false)
    private Long archiveId;

    /** 事件类型。 */
    @Column(name = "event_type", nullable = false, length = 50)
    private String eventType;

    /** 事件详情JSON。 */
    @Column(name = "event_detail", columnDefinition = "TEXT")
    private String eventDetail;

    /** 操作人标识。 */
    @Column(name = "operator_key", nullable = false, length = 64)
    private String operatorKey;

    /** 操作人姓名。 */
    @Column(name = "operator_name", length = 100)
    private String operatorName;

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
