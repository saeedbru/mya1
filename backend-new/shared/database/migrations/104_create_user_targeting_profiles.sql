-- 104_create_user_targeting_profiles.sql
CREATE TABLE IF NOT EXISTS user_targeting_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  domains TEXT[] NOT NULL DEFAULT '{}',
  roles TEXT[] NOT NULL DEFAULT '{}',
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_targeting_profiles_domains ON user_targeting_profiles USING GIN (domains);
CREATE INDEX IF NOT EXISTS idx_user_targeting_profiles_roles ON user_targeting_profiles USING GIN (roles);
