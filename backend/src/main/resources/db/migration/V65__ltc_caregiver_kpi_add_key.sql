ALTER TABLE ltc_caregiver_kpi
    ADD COLUMN caregiver_key VARCHAR(50);

CREATE INDEX idx_ltc_caregiver_kpi_key_period_status
    ON ltc_caregiver_kpi(caregiver_key, period, status);
