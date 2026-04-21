ALTER TABLE appointments
    ADD COLUMN appointment_type      VARCHAR(20) DEFAULT 'OUTPATIENT';

ALTER TABLE appointments
    ADD COLUMN appointment_type_name VARCHAR(50);

ALTER TABLE appointments
    ADD COLUMN team_name             VARCHAR(100);

ALTER TABLE appointments
    ADD COLUMN doctor_name           VARCHAR(50);

ALTER TABLE appointments
    ADD COLUMN linked_care_gap_id    BIGINT;

ALTER TABLE appointments
    ADD COLUMN linked_care_gap_code  VARCHAR(64);

ALTER TABLE appointments
    ADD COLUMN linked_care_gap_name  VARCHAR(128);

ALTER TABLE appointments
    ADD COLUMN result_json           TEXT;

ALTER TABLE appointments
    ADD COLUMN cancel_reason         VARCHAR(500);
