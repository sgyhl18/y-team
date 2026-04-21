ALTER TABLE profile_tasks
    ADD COLUMN due_date DATE NULL;

ALTER TABLE profile_tasks
    ADD COLUMN source_rule_code VARCHAR(64) NULL;

ALTER TABLE profile_tasks
    ADD COLUMN pathway_code VARCHAR(64) NULL;

ALTER TABLE profile_tasks
    ADD COLUMN clinical_context_key VARCHAR(64) NULL;

ALTER TABLE profile_tasks
    ADD COLUMN source_trace_id BIGINT NULL;

ALTER TABLE care_gap_instances
    ADD COLUMN source_trace_id BIGINT NULL;

ALTER TABLE followup_tasks
    ADD COLUMN source_trace_id BIGINT NULL;
