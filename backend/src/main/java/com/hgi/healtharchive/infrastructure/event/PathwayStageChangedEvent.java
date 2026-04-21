package com.hgi.healtharchive.infrastructure.event;

public class PathwayStageChangedEvent extends DomainEvent {

    private final Long enrollmentId;
    private final String pathwayCode;
    private final String pathwayName;
    private final String oldStage;
    private final String newStage;
    private final String newStageName;
    private final String reason;

    public PathwayStageChangedEvent(
            String personaKey,
            String triggerSource,
            String chainId,
            Long enrollmentId,
            String pathwayCode,
            String pathwayName,
            String oldStage,
            String newStage,
            String newStageName,
            String reason
    ) {
        super(personaKey, triggerSource, chainId);
        this.enrollmentId = enrollmentId;
        this.pathwayCode = pathwayCode;
        this.pathwayName = pathwayName;
        this.oldStage = oldStage;
        this.newStage = newStage;
        this.newStageName = newStageName;
        this.reason = reason;
    }

    public Long getEnrollmentId() {
        return enrollmentId;
    }

    public String getPathwayCode() {
        return pathwayCode;
    }

    public String getPathwayName() {
        return pathwayName;
    }

    public String getOldStage() {
        return oldStage;
    }

    public String getNewStage() {
        return newStage;
    }

    public String getNewStageName() {
        return newStageName;
    }

    public String getReason() {
        return reason;
    }
}
