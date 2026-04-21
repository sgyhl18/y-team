package com.hgi.healtharchive.domain.audit;

public final class HealthEventType {

    private HealthEventType() {
    }

    public static final String CARE_GAP_OPENED = "CARE_GAP_OPENED";
    public static final String CARE_GAP_CLOSED = "CARE_GAP_CLOSED";
    public static final String TASK_COMPLETED = "TASK_COMPLETED";
    public static final String VISIT_RECORDED = "VISIT_RECORDED";
    public static final String MEDICATION_PRESCRIBED = "MEDICATION_PRESCRIBED";
    public static final String HGI_RECALCULATED = "HGI_RECALCULATED";
    public static final String PATHWAY_CHANGED = "PATHWAY_CHANGED";
    public static final String WORKORDER_CREATED = "WORKORDER_CREATED";
    public static final String WORKORDER_RESOLVED = "WORKORDER_RESOLVED";
    public static final String APPOINTMENT_CREATED = "APPOINTMENT_CREATED";

    public static final String TASK_OVERDUE = "TASK_OVERDUE";
    public static final String SERVICE_APPROVED = "SERVICE_APPROVED";
    public static final String INCIDENT_REPORTED = "INCIDENT_REPORTED";
    public static final String LTC_SERVICE_DELIVERED = "LTC_SERVICE_DELIVERED";
    public static final String NOTIFICATION_SENT = "NOTIFICATION_SENT";

    public static final String CAT_BUSINESS = "BUSINESS_ACTIVITY";
    public static final String CAT_AGENT = "AGENT_SIGNAL";
    public static final String CAT_AUDIT = "AUDIT_ENRICHED";
}
