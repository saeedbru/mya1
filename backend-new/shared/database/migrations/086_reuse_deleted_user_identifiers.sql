-- Allow deleted users' identifiers to be used by a new active account.
-- Keep identifiers unique across active users only.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM users
    WHERE deleted_at IS NULL AND email IS NOT NULL
    GROUP BY LOWER(email)
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot create active-user email index: duplicate active emails exist';
  END IF;

  IF EXISTS (
    SELECT 1 FROM users
    WHERE deleted_at IS NULL AND username IS NOT NULL
    GROUP BY LOWER(username)
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot create active-user username index: duplicate active usernames exist';
  END IF;

  IF EXISTS (
    SELECT 1 FROM users
    WHERE deleted_at IS NULL AND phone IS NOT NULL
    GROUP BY phone
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot create active-user phone index: duplicate active phone numbers exist';
  END IF;
END $$;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_username_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_active_email
  ON users (LOWER(email))
  WHERE deleted_at IS NULL AND email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_active_username
  ON users (LOWER(username))
  WHERE deleted_at IS NULL AND username IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_active_phone
  ON users (phone)
  WHERE deleted_at IS NULL AND phone IS NOT NULL;
