-- 105_create_ad_events.sql
CREATE TABLE IF NOT EXISTS ad_events (
  id BIGSERIAL PRIMARY KEY,
  ad_id UUID NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('view', 'click', 'dismiss', 'hide')),
  placement TEXT NOT NULL DEFAULT 'global',
  user_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ad_events_ad_id_created_at ON ad_events (ad_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ad_events_type_placement_created_at ON ad_events (event_type, placement, created_at DESC);
