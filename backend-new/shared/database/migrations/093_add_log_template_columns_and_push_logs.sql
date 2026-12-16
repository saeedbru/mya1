-- Audit columns for sent SMS/email plus a log table for Web Push deliveries.
ALTER TABLE sms_logs ADD COLUMN IF NOT EXISTS template_key VARCHAR(120);
ALTER TABLE sms_logs ADD COLUMN IF NOT EXISTS locale VARCHAR(5);

ALTER TABLE email_logs ADD COLUMN IF NOT EXISTS template_key VARCHAR(120);
ALTER TABLE email_logs ADD COLUMN IF NOT EXISTS locale VARCHAR(5);

CREATE TABLE IF NOT EXISTS push_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    subscription_id BIGINT REFERENCES push_subscriptions(id) ON DELETE SET NULL,
    title TEXT,
    body TEXT NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failed', 'simulated', 'expired')),
    error TEXT,
    attempts INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_logs_user_id ON push_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_push_logs_created_at ON push_logs(created_at DESC);
