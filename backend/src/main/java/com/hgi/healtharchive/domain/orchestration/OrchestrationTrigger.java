package com.hgi.healtharchive.domain.orchestration;

public record OrchestrationTrigger(
        String personId,
        String source,
        SyncMode syncMode
) {
    public enum SyncMode { EVENT, BATCH }

    public static OrchestrationTrigger of(String personId, String source) {
        return new OrchestrationTrigger(personId, source, SyncMode.EVENT);
    }

    public static OrchestrationTrigger batch(String personId) {
        return new OrchestrationTrigger(personId, "BATCH_NIGHTLY", SyncMode.BATCH);
    }
}
