package com.hgi.healtharchive.domain.ltcshared;

/**
 * 天津 LTC 监督任务状态。
 * 状态机: ASSIGNED → ACCEPTED → IN_PROGRESS → COMPLETED / RETURNED。
 */
public enum LtcTaskStatus {
    /** 已指派（管理岗创建）。 */
    ASSIGNED,
    /** 已接收（专员确认）。 */
    ACCEPTED,
    /** 进行中（开始监督）。 */
    IN_PROGRESS,
    /** 已完成。 */
    COMPLETED,
    /** 已退回。 */
    RETURNED
}
