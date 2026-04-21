ALTER TABLE clinical_checks
    MODIFY COLUMN is_completed BOOLEAN DEFAULT FALSE;

ALTER TABLE screening_records
    MODIFY COLUMN is_completed BOOLEAN DEFAULT FALSE;
