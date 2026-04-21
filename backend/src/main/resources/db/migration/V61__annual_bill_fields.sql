ALTER TABLE annual_insurance_stats ADD COLUMN pool_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN account_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN commercial_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN cash_paid INT DEFAULT 0;
