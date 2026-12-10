CREATE TABLE IF NOT EXISTS pending_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255),
  phone VARCHAR(20),
  username VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  password_salt VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  type VARCHAR(20) NOT NULL DEFAULT 'individual' CHECK (type IN ('individual', 'legal')),
  locale VARCHAR(5) NOT NULL DEFAULT 'fa' CHECK (locale IN ('fa', 'en')),
  otp_code_hash VARCHAR(255) NOT NULL,
  sms_otp_code_hash VARCHAR(255),
  otp_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  otp_attempts INTEGER NOT NULL DEFAULT 0,
  otp_last_sent_at TIMESTAMP WITH TIME ZONE,
  sms_resend_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT pending_registrations_contact_required CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_pending_registrations_email
  ON pending_registrations (LOWER(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_pending_registrations_phone
  ON pending_registrations (phone) WHERE phone IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_pending_registrations_username
  ON pending_registrations (LOWER(username));
