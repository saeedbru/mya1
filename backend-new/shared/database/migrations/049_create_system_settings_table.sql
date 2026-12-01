-- Migration: Create system_settings table
-- Description: System-wide key-value settings store

CREATE TABLE IF NOT EXISTS system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key VARCHAR(255) UNIQUE NOT NULL,
    value JSONB NOT NULL DEFAULT '{}',
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_settings_key ON system_settings(key);

COMMENT ON TABLE system_settings IS 'System-wide key-value settings';
COMMENT ON COLUMN system_settings.key IS 'Unique setting key';
COMMENT ON COLUMN system_settings.value IS 'Setting value as JSON';
