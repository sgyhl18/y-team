package com.hgi.healtharchive.domain.ltcsupervision;

import com.hgi.healtharchive.domain.ltcshared.LtcTaskStatus;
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

import java.time.LocalDateTime;

/**
 * 监督任务实体。
 */
@Entity
@Table(name = "ltc_supervision_task")
@Data
@NoArgsConstructor
public class LtcSupervisionTask {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 关联档案编号。 */
    @Column(name = "archive_no", nullable = false, length = 32)
    private String archiveNo;

    /** 参保人标识。 */
    @Column(name = "persona_key", nullable = false, length = 64)
    private String personaKey;

    /** 参保人姓名。 */
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    /** 关联评估ID。 */
    @Column(name = "assessment_id")
    private Long assessmentId;

    /** 管理岗标识（指派人）。 */
    @Column(name = "supervisor_key", length = 64)
    private String supervisorKey;

    /** 专员标识（执行人）。 */
    @Column(name = "specialist_key", nullable = false, length = 64)
    private String specialistKey;

    /** 任务状态（禁止直接 set，通过领域方法变更）。 */
    @Setter(AccessLevel.NONE)
    @Column(nullable = false, length = 20)
    private String status = LtcTaskStatus.ASSIGNED.name();

    /** 指派时间。 */
    @Column(name = "assigned_at", nullable = false)
    private LocalDateTime assignedAt;

    /** 接收时间。 */
    @Column(name = "accepted_at")
    private LocalDateTime acceptedAt;

    /** SLA 截止时间。 */
    @Column(name = "sla_deadline")
    private LocalDateTime slaDeadline;

    /** 完成时间。 */
    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    /** 数据来源。 */
    @Column(name = "source_system", length = 20)
    private String sourceSystem = "LOCAL";

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    /** 更新时间。 */
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    /**
     * 专员接收任务。
     */
    public void accept() {
        requireStatus(LtcTaskStatus.ASSIGNED, "accept");
        this.status = LtcTaskStatus.ACCEPTED.name();
        this.acceptedAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    /**
     * 开始监督。
     */
    public void start() {
        requireStatus(LtcTaskStatus.ACCEPTED, "start");
        this.status = LtcTaskStatus.IN_PROGRESS.name();
        this.updatedAt = LocalDateTime.now();
    }

    /**
     * 完成监督。
     */
    public void complete() {
        requireStatus(LtcTaskStatus.IN_PROGRESS, "complete");
        this.status = LtcTaskStatus.COMPLETED.name();
        this.completedAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    /**
     * 退回任务。
     */
    public void returnTask() {
        requireStatus(LtcTaskStatus.IN_PROGRESS, "return");
        this.status = LtcTaskStatus.RETURNED.name();
        this.updatedAt = LocalDateTime.now();
    }

    private void requireStatus(LtcTaskStatus expected, String action) {
        if (!this.status.equals(expected.name())) {
            throw new IllegalStateException(
                    "Cannot " + action + " task: current status=" + status + ", expected=" + expected);
        }
    }
}
