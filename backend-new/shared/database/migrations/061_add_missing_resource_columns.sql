-- Migration: Add missing resource columns
-- Description: Add columns that were missing from the resources table due to migration 011 being modified after initial application

BEGIN;

ALTER TABLE resources ADD COLUMN IF NOT EXISTS description_fa TEXT;
ALTER TABLE resources ADD COLUMN IF NOT EXISTS tags VARCHAR(255)[];
ALTER TABLE resources ADD COLUMN IF NOT EXISTS category VARCHAR(255);
ALTER TABLE resources ADD COLUMN IF NOT EXISTS cost NUMERIC(12, 2);
ALTER TABLE resources ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'USD';
ALTER TABLE resources ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '{}';
ALTER TABLE resources ADD COLUMN IF NOT EXISTS location JSONB DEFAULT '{}';
ALTER TABLE resources ADD COLUMN IF NOT EXISTS availability JSONB DEFAULT '{}';

COMMENT ON COLUMN resources.description_fa IS 'Persian/Farsi description for resources';
COMMENT ON COLUMN resources.tags IS 'Resource tags array';
COMMENT ON COLUMN resources.category IS 'Resource category';
COMMENT ON COLUMN resources.cost IS 'Resource cost/price';
COMMENT ON COLUMN resources.currency IS 'Currency for cost (default USD)';
COMMENT ON COLUMN resources.specifications IS 'Technical specifications';
COMMENT ON COLUMN resources.location IS 'Location information';
COMMENT ON COLUMN resources.availability IS 'Availability schedule/info';

COMMIT;
