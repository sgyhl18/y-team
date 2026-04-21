ALTER TABLE annual_insurance_stats
    MODIFY COLUMN has_htn BOOLEAN DEFAULT FALSE;

ALTER TABLE annual_insurance_stats
    MODIFY COLUMN has_dm BOOLEAN DEFAULT FALSE;

ALTER TABLE annual_insurance_stats
    MODIFY COLUMN has_cad BOOLEAN DEFAULT FALSE;
