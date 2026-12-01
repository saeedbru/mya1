-- Migration: Create sessions table
-- Description: Create the sessions table for managing user sessions

CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    
    -- Session Data
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    refresh_token_hash VARCHAR(255) UNIQUE,
    
    -- Device Info
    user_agent TEXT,
    ip_address INET,
    device_fingerprint VARCHAR(255),
    
    -- Session Status
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    revoked_at TIMESTAMP WITH TIME ZONE,
    revoked_reason VARCHAR(100),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT valid_expiry CHECK (expires_at > created_at)
);

-- Indexes
CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at) WHERE revoked_at IS NULL;
CREATE INDEX idx_sessions_device_fingerprint ON sessions(device_fingerprint);

-- Foreign key (will be added in a separate migration)
-- ALTER TABLE sessions ADD CONSTRAINT fk_sessions_user_id 
--     FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- Comments
COMMENT ON TABLE sessions IS 'User sessions for authentication management';
COMMENT ON COLUMN sessions.id IS 'Unique session identifier';
COMMENT ON COLUMN sessions.user_id IS 'Reference to user';
COMMENT ON COLUMN sessions.token_hash IS 'Hashed access token';
COMMENT ON COLUMN sessions.refresh_token_hash IS 'Hashed refresh token';
COMMENT ON COLUMN sessions.device_fingerprint IS 'Device fingerprint for security';
COMMENT ON COLUMN sessions.expires_at IS 'Session expiration time';
COMMENT ON COLUMN sessions.revoked_at IS 'When session was revoked';
COMMENT ON COLUMN sessions.revoked_reason IS 'Reason for revocation';
