-- Store the sender (from_number / sender_id) used for each SMS log so it can
-- be displayed in the admin SMS recent-activity table.
ALTER TABLE sms_logs ADD COLUMN IF NOT EXISTS from_number VARCHAR(120);
