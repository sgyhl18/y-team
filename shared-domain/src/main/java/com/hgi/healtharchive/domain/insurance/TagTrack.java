package com.hgi.healtharchive.domain.insurance;

/**
 * Five-track classification for audience tags.
 * Separates main layer determination from disease programs, episodes, etc.
 */
public enum TagTrack {
    main_layer,       // L0~L5, mutually exclusive arbitration
    audience,         // demographic tags (child, DEM_SCREEN_65P)
    disease_program,  // chronic disease management programs
    episode,          // acute event flags (time-windowed, Phase 2)
    special_access    // special access channels (rare disease)
}
