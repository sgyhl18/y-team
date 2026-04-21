ALTER TABLE rule_business_idempotency
    ADD COLUMN key_version INT NOT NULL DEFAULT 1;

ALTER TABLE rule_business_idempotency
    DROP INDEX uk_rule_business_idempotency;

ALTER TABLE rule_business_idempotency
    ADD CONSTRAINT uk_rule_business_idempotency UNIQUE (domain_type, business_key, key_version);
