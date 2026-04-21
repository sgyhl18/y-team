package com.hgi.healtharchive.infrastructure.event;

public class VitalRecordedEvent extends DomainEvent {

    private final Long measurementId;
    private final String vitalType;
    private final String value;

    public VitalRecordedEvent(
            String personaKey,
            String triggerSource,
            String chainId,
            Long measurementId,
            String vitalType,
            String value
    ) {
        super(personaKey, triggerSource, chainId);
        this.measurementId = measurementId;
        this.vitalType = vitalType;
        this.value = value;
    }

    public Long getMeasurementId() {
        return measurementId;
    }

    public String getVitalType() {
        return vitalType;
    }

    public String getValue() {
        return value;
    }
}
