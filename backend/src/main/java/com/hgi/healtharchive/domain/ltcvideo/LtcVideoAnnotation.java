package com.hgi.healtharchive.domain.ltcvideo;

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
 * 视频标注（时间轴上的备注/违规/问题标记）。
 */
@Entity
@Table(name = "ltc_video_annotation")
@Data
@NoArgsConstructor
public class LtcVideoAnnotation {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属会话ID。 */
    @Column(name = "session_id", nullable = false)
    private Long sessionId;

    /** 视频时间戳（毫秒）。 */
    @Column(name = "timestamp_ms", nullable = false)
    private Long timestampMs;

    /** 标注内容。 */
    @Column(nullable = false, length = 500)
    private String content;

    /** 分类: NOTE / VIOLATION / ISSUE。 */
    @Column(nullable = false, length = 20)
    private String category = "NOTE";

    /** 标注人标识。 */
    @Column(name = "annotated_by", nullable = false, length = 64)
    private String annotatedBy;

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
