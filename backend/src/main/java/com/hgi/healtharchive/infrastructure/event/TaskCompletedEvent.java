package com.hgi.healtharchive.infrastructure.event;

public class TaskCompletedEvent extends DomainEvent {

    private final Long taskId;
    private final String taskType;
    private final Long careGapInstanceId;
    private final String triggersRecalc;
    private final String doctorKey;
    private final String taskTitle;
    private final String taskSemanticType;
    private final String clinicalContextKey;

    public TaskCompletedEvent(
            String personaKey,
            String triggerSource,
            String chainId,
            Long taskId,
            String taskType,
            Long careGapInstanceId,
            String triggersRecalc,
            String doctorKey,
            String taskTitle,
            String taskSemanticType,
            String clinicalContextKey
    ) {
        super(personaKey, triggerSource, chainId);
        this.taskId = taskId;
        this.taskType = taskType;
        this.careGapInstanceId = careGapInstanceId;
        this.triggersRecalc = triggersRecalc;
        this.doctorKey = doctorKey;
        this.taskTitle = taskTitle;
        this.taskSemanticType = taskSemanticType;
        this.clinicalContextKey = clinicalContextKey;
    }

    public Long getTaskId() {
        return taskId;
    }

    public String getTaskType() {
        return taskType;
    }

    public Long getCareGapInstanceId() {
        return careGapInstanceId;
    }

    public String getTriggersRecalc() {
        return triggersRecalc;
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

    public String getClinicalContextKey() {
        return clinicalContextKey;
    }
}
