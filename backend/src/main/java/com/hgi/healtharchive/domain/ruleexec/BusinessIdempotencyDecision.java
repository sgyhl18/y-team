package com.hgi.healtharchive.domain.ruleexec;

public record BusinessIdempotencyDecision(
        boolean duplicate,
        String businessKey,
        Long existingEntityId,
        Long existingSourceTraceId,
        String domainType,
        Integer keyVersion,
        BusinessIdempotencyRecord record
) {
}
