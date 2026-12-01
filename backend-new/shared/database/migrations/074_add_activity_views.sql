-- Migration: Add views count to activities
-- Description: Track number of times an activity has been viewed

BEGIN;

ALTER TABLE activities ADD COLUMN IF NOT EXISTS views INTEGER DEFAULT 0;

COMMENT ON COLUMN activities.views IS 'Number of times the activity has been viewed';

COMMIT;
