package com.hgi.healtharchive.infrastructure.event;

public class CareGapStatusChangedEvent extends DomainEvent {

    private final Long instanceId;
    private final String gapCode;
    private final String gapName;
    private final String oldStatus;
    private final String newStatus;
    private final String reason;
    private final String doctorKey;
    private final String taskTitle;
    private final String taskSemanticType;

    public CareGapStatusChangedEvent(
            String personaKey,
            String triggerSource,
            String chainId,
            Long instanceId,
            String gapCode,
            String gapName,
            String oldStatus,
            String newStatus,
            String reason,
            String doctorKey,
            String taskTitle,
            String taskSemanticType
    ) {
        super(personaKey, triggerSource, chainId);
        this.instanceId = instanceId;
        this.gapCode = gapCode;
        this.gapName = gapName;
        this.oldStatus = oldStatus;
        this.newStatus = newStatus;
        this.reason = reason;
        this.doctorKey = doctorKey;
        this.taskTitle = taskTitle;
        this.taskSemanticType = taskSemanticType;
    }

    public Long getInstanceId() {
        return instanceId;
    }

    public String getGapCode() {
        return gapCode;
    }

    public String getGapName() {
        return gapName;
    }

    public String getOldStatus() {
        return oldStatus;
    }

    public String getNewStatus() {
        return newStatus;
    }

    public String getReason() {
        return reason;
    }

    public String getDoctorKey() {
        return doctorKey;
    }

    public String getTaskTitle() {
        return taskTitle;
    }

    public String getTaskSemanticType() {
        return taskSemanticType;
    }
}
