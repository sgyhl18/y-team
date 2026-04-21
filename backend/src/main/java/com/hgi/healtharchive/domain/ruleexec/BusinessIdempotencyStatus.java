package com.hgi.healtharchive.domain.ruleexec;

public enum BusinessIdempotencyStatus {
    RESERVED,
    CREATED,
    SKIPPED_DUPLICATE,
    FAILED_AFTER_RESERVE
}
