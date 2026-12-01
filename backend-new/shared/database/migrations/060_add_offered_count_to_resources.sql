-- Migration: Add offered_count to resources
-- Description: Allow manual offered count for marketplace resources

ALTER TABLE resources ADD COLUMN IF NOT EXISTS offered_count INTEGER NOT NULL DEFAULT 0;

COMMENT ON COLUMN resources.offered_count IS 'Manual offered count for marketplace resources';
