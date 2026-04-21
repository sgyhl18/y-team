ALTER TABLE annual_insurance_stats
    ADD COLUMN expected_annual_cost DOUBLE NULL COMMENT 'Python-calibrated expected annual cost';

ALTER TABLE annual_insurance_stats
    ADD COLUMN disease_mult DOUBLE NULL COMMENT 'Python-calibrated disease multiplier';
