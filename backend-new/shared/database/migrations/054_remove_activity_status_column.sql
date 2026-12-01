-- Migration: Remove status column from activities table
-- Description: Remove the status column and related constraints/indexes from activities

-- Drop the status index
DROP INDEX IF EXISTS idx_activities_status;

-- Drop the status constraint
ALTER TABLE activities DROP CONSTRAINT IF EXISTS valid_status;

-- Drop the status column
ALTER TABLE activities DROP COLUMN IF EXISTS status;

