ALTER TABLE legal_users
  ADD COLUMN IF NOT EXISTS role_start_date DATE,
  ADD COLUMN IF NOT EXISTS role_end_date DATE,
  ADD COLUMN IF NOT EXISTS description TEXT;
