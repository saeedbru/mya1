-- 101_add_featured_to_resources.sql
ALTER TABLE resources
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_resources_marketplace_featured
  ON resources (is_featured, created_at DESC)
  WHERE deleted_at IS NULL AND listing_status = 'for_sale' AND visibility = 'public';
