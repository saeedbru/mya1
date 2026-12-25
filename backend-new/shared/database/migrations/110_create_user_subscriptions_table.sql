-- 110_create_user_subscriptions_table.sql
-- Minimal table to satisfy ads.controller plan_type lookup (previously caused
-- "relation "user_subscriptions" does not exist" errors in DB logs).
-- Keep schema minimal; extend with additive migrations when subscription features land.

CREATE TABLE IF NOT EXISTS user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_type VARCHAR(50) NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user_id ON user_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user_expires ON user_subscriptions(user_id, expires_at);