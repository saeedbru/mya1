-- Migration: Create settings table
-- Description: Create table for system and user settings

CREATE TABLE IF NOT EXISTS settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Scope
    scope VARCHAR(20) NOT NULL,
    user_id UUID,
    
    -- Key-Value
    key VARCHAR(255) NOT NULL,
    value JSONB NOT NULL,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(scope, user_id, key)
);

-- Indexes
CREATE INDEX idx_settings_scope ON settings(scope);
CREATE INDEX idx_settings_user_id ON settings(user_id);
CREATE INDEX idx_settings_key ON settings(key);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_settings_updated_at
    BEFORE UPDATE ON settings
    FOR EACH ROW
    EXECUTE FUNCTION update_settings_updated_at();

-- Comments
COMMENT ON TABLE settings IS 'System and user settings';
COMMENT ON COLUMN settings.scope IS 'Setting scope: system or user';
COMMENT ON COLUMN settings.user_id IS 'User ID (null for system settings)';
COMMENT ON COLUMN settings.key IS 'Setting key';
COMMENT ON COLUMN settings.value IS 'Setting value (JSON)';