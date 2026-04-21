ALTER TABLE health_event_log ADD COLUMN event_category VARCHAR(30) NULL;
ALTER TABLE health_event_log ADD COLUMN actor_key VARCHAR(50) NULL;
ALTER TABLE health_event_log ADD COLUMN entity_type VARCHAR(50) NULL;
ALTER TABLE health_event_log ADD COLUMN entity_id VARCHAR(50) NULL;
ALTER TABLE health_event_log ADD COLUMN context_json TEXT NULL;
ALTER TABLE health_event_log ADD COLUMN result_json TEXT NULL;
ALTER TABLE health_event_log ADD COLUMN rule_version VARCHAR(20) NULL;

UPDATE health_event_log
SET event_category = 'BUSINESS_ACTIVITY'
WHERE event_category IS NULL;

CREATE INDEX idx_health_event_category ON health_event_log(event_category);
CREATE INDEX idx_health_event_actor ON health_event_log(actor_key);
CREATE INDEX idx_health_event_entity ON health_event_log(entity_type, entity_id);
