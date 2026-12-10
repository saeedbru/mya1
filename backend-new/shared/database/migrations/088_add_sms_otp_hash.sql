-- Store a separate OTP hash for SMS so the verified channel matches the user's choice.
ALTER TABLE users ADD COLUMN IF NOT EXISTS sms_otp_code_hash VARCHAR(255);
