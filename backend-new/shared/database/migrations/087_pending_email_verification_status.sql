-- Keep new registrations unable to sign in until their email is verified.
ALTER TABLE users DROP CONSTRAINT IF EXISTS valid_status;
ALTER TABLE users ADD CONSTRAINT valid_status CHECK (status IN ('active', 'pending_verification', 'suspended', 'deleted'));
