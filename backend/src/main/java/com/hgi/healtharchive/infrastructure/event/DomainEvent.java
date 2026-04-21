package com.hgi.healtharchive.infrastructure.event;

import java.time.LocalDateTime;
import java.util.UUID;

public abstract class DomainEvent {

    private final String personaKey;
    private final String triggerSource;
    private final String chainId;
    private final LocalDateTime occurredAt;

    protected DomainEvent(String personaKey, String triggerSource, String chainId) {
        this.personaKey = personaKey;
        this.triggerSource = triggerSource;
        this.chainId = chainId != null && !chainId.isBlank() ? chainId : UUID.randomUUID().toString();
        this.occurredAt = LocalDateTime.now();
    }

    public String getPersonaKey() {
        return personaKey;
    }

    public String getTriggerSource() {
        return triggerSource;
    }

    public String getChainId() {
        return chainId;
    }

    public LocalDateTime getOccurredAt() {
        return occurredAt;
    }
}
