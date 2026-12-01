-- Migration: Remove activity name field
-- Description: Make title nullable and drop activityname column from activities table

BEGIN;

-- Make title nullable since name field is removed
ALTER TABLE activities ALTER COLUMN title DROP NOT NULL;

-- Drop the legacy activityname column
ALTER TABLE activities DROP COLUMN IF EXISTS activityname;

-- Drop comments related to activity name
COMMENT ON COLUMN activities.title IS NULL;

COMMIT;
