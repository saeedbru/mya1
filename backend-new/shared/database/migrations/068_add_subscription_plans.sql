-- Migration: Add subscription plans to users table
-- Description: Add plan_type, plan_expires_at, extra_storage, and usage counters to users table

-- Add plan columns to users table
ALTER TABLE users 
  ADD COLUMN IF NOT EXISTS plan_type VARCHAR(20) NOT NULL DEFAULT 'basic',
  ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS extra_storage_gb INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS extra_storage_cost INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_projects INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_activities INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_resources INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_storage_bytes BIGINT NOT NULL DEFAULT 0;

-- Add constraint for plan_type
ALTER TABLE users 
  ADD CONSTRAINT valid_plan_type 
  CHECK (plan_type IN ('basic', 'professional', 'unlimited'));

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_plan_type ON users(plan_type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_plan_expires_at ON users(plan_expires_at) WHERE deleted_at IS NULL;

-- Add comments
COMMENT ON COLUMN users.plan_type IS 'Subscription plan: basic, professional, unlimited';
COMMENT ON COLUMN users.plan_expires_at IS 'Plan expiration date (null for unlimited or basic)';
COMMENT ON COLUMN users.extra_storage_gb IS 'Additional storage in GB beyond plan limit';
COMMENT ON COLUMN users.extra_storage_cost IS 'Cost of additional storage in tomans';
COMMENT ON COLUMN users.usage_projects IS 'Current number of projects created by user';
COMMENT ON COLUMN users.usage_activities IS 'Current number of activities created by user';
COMMENT ON COLUMN users.usage_resources IS 'Current number of resources created by user';
COMMENT ON COLUMN users.usage_storage_bytes IS 'Current storage usage in bytes';
