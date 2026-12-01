-- Migration: Add sold_count and available_count to resources
-- Description: Allow manual sold and available counts for marketplace resources

ALTER TABLE resources ADD COLUMN IF NOT EXISTS sold_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE resources ADD COLUMN IF NOT EXISTS available_count INTEGER NOT NULL DEFAULT 0;

COMMENT ON COLUMN resources.sold_count IS 'Manual sold count for marketplace resources';
COMMENT ON COLUMN resources.available_count IS 'Manual available count for marketplace resources';
