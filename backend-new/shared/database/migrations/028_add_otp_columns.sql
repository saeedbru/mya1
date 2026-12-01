-- Migration: Add OTP and auth columns to users table
-- Description: Support OTP login, password reset, and mobile field

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_code_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_attempts INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_last_sent_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_code_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_expires_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_attempts INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_last_sent_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;

CREATE INDEX IF NOT EXISTS idx_users_otp_expires ON users(otp_expires_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_password_reset_expires ON users(password_reset_expires_at) WHERE deleted_at IS NULL;

COMMENT ON COLUMN users.otp_code_hash IS 'Hashed OTP code for login/reset';
COMMENT ON COLUMN users.otp_expires_at IS 'OTP expiration timestamp';
COMMENT ON COLUMN users.otp_attempts IS 'OTP verification attempts';
COMMENT ON COLUMN users.otp_last_sent_at IS 'Last OTP send timestamp';
COMMENT ON COLUMN users.password_reset_code_hash IS 'Hashed password reset code';
COMMENT ON COLUMN users.password_reset_expires_at IS 'Password reset expiration';
COMMENT ON COLUMN users.password_reset_attempts IS 'Password reset attempts';
COMMENT ON COLUMN users.password_reset_last_sent_at IS 'Last password reset send timestamp';
COMMENT ON COLUMN users.avatar_url IS 'User avatar URL';

COMMIT;
