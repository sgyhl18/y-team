package com.hgi.healtharchive.domain.health;

public record EmergencyContact(
        String name,
        String phone,
        String relation,
        int priority
) {}
