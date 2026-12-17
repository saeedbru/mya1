-- Migration: Add updated_at column to guest_sessions
-- Description: Add updated_at timestamp column to guest_sessions table so the
-- trigger_update_guest_sessions_updated_at trigger (update_users_updated_at) can
-- maintain the updated_at value without failing on missing column.

ALTER TABLE guest_sessions
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
