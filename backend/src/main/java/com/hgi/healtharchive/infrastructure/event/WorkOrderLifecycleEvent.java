package com.hgi.healtharchive.infrastructure.event;

public class WorkOrderLifecycleEvent extends DomainEvent {

    private final Long workOrderId;
    private final String oldStatus;
    private final String newStatus;

    public WorkOrderLifecycleEvent(String personaKey, String triggerSource, String chainId, Long workOrderId, String oldStatus, String newStatus) {
        super(personaKey, triggerSource, chainId);
        this.workOrderId = workOrderId;
        this.oldStatus = oldStatus;
        this.newStatus = newStatus;
    }

    public Long getWorkOrderId() {
        return workOrderId;
    }

    public String getOldStatus() {
        return oldStatus;
    }

    public String getNewStatus() {
        return newStatus;
    }
}
