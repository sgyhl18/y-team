package com.hgi.healtharchive.domain.referralcenter;

public final class ReferralStatus {

    private ReferralStatus() {
    }

    public static final String LEGACY_PROCESSING = "processing";
    public static final String LEGACY_COMPLETED = "completed";

    public static final String PENDING = "pending";
    public static final String ROUTING = "routing";
    public static final String DIRECT_BOOKING = "direct_booking";
    public static final String TRIAGING = "triaging";
    public static final String FAST_TRACKED = "fast_tracked";
    public static final String ADVICE_REQUESTED = "advice_requested";
    public static final String ADVICE_GIVEN = "advice_given";
    public static final String SCHEDULED = "scheduled";
    public static final String IN_PROGRESS = "in_progress";
    public static final String SPECIALIST_DONE = "specialist_done";
    public static final String REFERRING_BACK = "referring_back";
    public static final String CLOSED = "closed";
}
