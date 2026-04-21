-- S31-B: link LTC dispatch caregivers to real caregiver/home-visit records

ALTER TABLE ltc_caregivers
    ADD COLUMN caregiver_key VARCHAR(50) DEFAULT NULL COMMENT 'FK-like key to caregiver_profiles/home_visit_records';

CREATE INDEX idx_ltc_caregivers_key ON ltc_caregivers(caregiver_key);

-- Backfill when the demo caregiver name already exists in ltc_caregivers.
UPDATE ltc_caregivers
SET caregiver_key = 'cg_main'
WHERE caregiver_key IS NULL
  AND name = '陈慧敏';

INSERT INTO ltc_caregivers (name, phone, org, caregiver_key, rating, specialties, available)
SELECT '陈慧敏', '13600136000', '杨浦区长护险照护服务站', 'cg_main', 4.9, '居家照护,血压监测,血糖监测', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM ltc_caregivers WHERE caregiver_key = 'cg_main'
);
