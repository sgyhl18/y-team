CREATE TABLE vital_correction_log (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    vital_id BIGINT NOT NULL,
    correction_type VARCHAR(16) NOT NULL,
    original_value1 DECIMAL(10,2) NULL,
    original_value2 DECIMAL(10,2) NULL,
    corrected_value1 DECIMAL(10,2) NULL,
    corrected_value2 DECIMAL(10,2) NULL,
    reason TEXT NOT NULL,
    corrector_id VARCHAR(64) NOT NULL,
    corrector_role VARCHAR(16) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_vcl_vital FOREIGN KEY (vital_id) REFERENCES vital_measurements(id),
    INDEX idx_vcl_vital (vital_id, created_at)
);

ALTER TABLE vital_measurements
    ADD COLUMN recorder_id VARCHAR(64) NULL;

ALTER TABLE vital_measurements
    ADD COLUMN correction_version INT NOT NULL DEFAULT 0;

ALTER TABLE vital_measurements
    ADD COLUMN is_corrected BOOLEAN NOT NULL DEFAULT FALSE;
