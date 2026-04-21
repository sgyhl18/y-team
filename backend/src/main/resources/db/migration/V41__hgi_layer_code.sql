-- =============================================================================
-- V41: Add layer_code column to hgi_scores table
--      Stores the population stratification layer (L0-L5/S) determined by
--      StratificationService when matching enrollee data against audience_tags.
-- =============================================================================
ALTER TABLE hgi_scores ADD COLUMN layer_code VARCHAR(10) DEFAULT NULL;
