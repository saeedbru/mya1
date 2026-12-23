-- 102_add_targeting_to_ads.sql
ALTER TABLE ads
  ADD COLUMN IF NOT EXISTS placement TEXT NOT NULL DEFAULT 'global',
  ADD COLUMN IF NOT EXISTS target_plans TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS target_locale TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_ads_active_placement
  ON ads (placement, is_active, position)
  WHERE deleted_at IS NULL;
