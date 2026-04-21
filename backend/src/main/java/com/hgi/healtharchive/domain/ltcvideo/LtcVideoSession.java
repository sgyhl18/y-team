package com.hgi.healtharchive.domain.ltcvideo;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * 视频会话实体。
 */
@Entity
@Table(name = "ltc_video_session")
@Data
@NoArgsConstructor
public class LtcVideoSession {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 会话编码。 */
    @Column(name = "session_code", nullable = false, unique = true, length = 64)
    private String sessionCode;

    /** 关联评估ID。 */
    @Column(name = "assessment_id")
    private Long assessmentId;

    /** 关联档案编号。 */
    @Column(name = "archive_no", length = 32)
    private String archiveNo;

    /** 评估人员标识。 */
    @Column(name = "assessor_key", nullable = false, length = 64)
    private String assessorKey;

    /** 专员标识。 */
    @Column(name = "specialist_key", nullable = false, length = 64)
    private String specialistKey;

    /** 评估机构标识（机构隔离）。 */
    @Column(name = "org_key", length = 64)
    private String orgKey;

    /** 状态（禁止直接 set）。 */
    @Setter(AccessLevel.NONE)
    @Column(nullable = false, length = 20)
    private String status = "WAITING";

    /** VideoGateway 房间ID。 */
    @Column(name = "room_id", length = 64)
    private String roomId;

    /** 开始时间。 */
    @Column(name = "started_at")
    private LocalDateTime startedAt;

    /** 结束时间。 */
    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    /** 录制文件存储key。 */
    @Column(name = "recording_key", length = 256)
    private String recordingKey;

    /** 存储桶。 */
    @Column(name = "storage_bucket", length = 64)
    private String storageBucket = "ltc-video";

    /** 时长（秒）。 */
    @Column(name = "duration_seconds")
    private Integer durationSeconds;

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    /** 更新时间。 */
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    /**
     * 开始视频。
     */
    public void start(String roomId) {
        requireStatus("WAITING", "start");
        this.status = "LIVE";
        this.roomId = roomId;
        this.startedAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    /**
     * 结束视频。
     */
    public void end() {
        requireStatus("LIVE", "end");
        this.status = "ENDED";
        this.endedAt = LocalDateTime.now();
        if (this.startedAt != null) {
            this.durationSeconds = Math.toIntExact(Duration.between(this.startedAt, this.endedAt).getSeconds());
        }
        this.updatedAt = LocalDateTime.now();
    }

    /**
     * 归档视频。
     */
    public void archive(String recordingKey) {
        requireStatus("ENDED", "archive");
        this.status = "ARCHIVED";
        this.recordingKey = recordingKey;
        this.updatedAt = LocalDateTime.now();
    }

    private void requireStatus(String expected, String action) {
        if (!this.status.equals(expected)) {
            throw new IllegalStateException(
                    "Cannot " + action + " session: current=" + status + ", expected=" + expected);
        }
    }
}
