-- Migration: Create guest_sessions table
-- Description: Track guest/anonymous user sessions and visits

CREATE TABLE IF NOT EXISTS guest_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Session identification
    session_id VARCHAR(255) NOT NULL,
    device_fingerprint VARCHAR(64),
    
    -- Network info
    ip_address INET,
    user_agent TEXT,
    
    -- Location/Referrer
    referrer TEXT,
    landing_page TEXT DEFAULT '/',
    current_page TEXT,
    
    -- Geo info (optional)
    country_code CHAR(2),
    city VARCHAR(100),
    
    -- Timestamps
    first_visit TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() + INTERVAL '30 days',
    
    -- Counters
    page_views INTEGER DEFAULT 1,
    is_bounce BOOLEAN DEFAULT TRUE,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'expired', 'converted')),
    
    -- If guest converts to registered user
    converted_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    converted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_guest_sessions_session_id ON guest_sessions(session_id) WHERE status = 'active';
CREATE INDEX idx_guest_sessions_ip ON guest_sessions(ip_address);
CREATE INDEX idx_guest_sessions_device ON guest_sessions(device_fingerprint);
CREATE INDEX idx_guest_sessions_last_activity ON guest_sessions(last_activity DESC);
CREATE INDEX idx_guest_sessions_status ON guest_sessions(status);
CREATE INDEX idx_guest_sessions_created ON guest_sessions(first_visit DESC);

-- Trigger for updated_at
CREATE TRIGGER trigger_update_guest_sessions_updated_at
    BEFORE UPDATE ON guest_sessions
    FOR EACH ROW
    EXECUTE FUNCTION update_users_updated_at();

COMMENT ON TABLE guest_sessions IS 'Anonymous/guest user sessions for analytics and tracking';
COMMENT ON COLUMN guest_sessions.session_id IS 'Client-side session identifier (cookie/localStorage)';
COMMENT ON COLUMN guest_sessions.device_fingerprint IS 'Hashed user agent + IP for deduplication';
COMMENT ON COLUMN guest_sessions.converted_user_id IS 'User ID if guest registers later';