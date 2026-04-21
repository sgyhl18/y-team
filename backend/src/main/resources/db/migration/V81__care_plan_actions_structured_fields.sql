ALTER TABLE care_plan_actions
    ADD COLUMN service_code VARCHAR(20) NULL;

ALTER TABLE care_plan_actions
    ADD COLUMN structured_type VARCHAR(30) NULL;
