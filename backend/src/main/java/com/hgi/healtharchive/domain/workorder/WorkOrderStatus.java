package com.hgi.healtharchive.domain.workorder;

public enum WorkOrderStatus {
    pending,
    reviewing,
    approved,
    rejected,
    notified,
    PENDING_ACCEPT,
    IN_PROGRESS,
    PENDING_QC,
    DONE,
    REJECTED,
    CLOSED
}
