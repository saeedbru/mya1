-- 107_allow_multiple_legal_user_roles_per_org.sql
-- @renamed-from: 102_allow_multiple_legal_user_roles.sql
-- Allow multiple legal-entity team roles per user (one row per role).
-- Replaces the old uniqueness (user_id, organization_id) with (user_id, organization_id, role).
-- NOTE: Renamed from duplicated 102_allow_multiple_legal_user_roles.sql to fix migration-number collision.
--       SQL is idempotent so environments that already applied the old filename can safely apply this filename once.
ALTER TABLE legal_users DROP CONSTRAINT IF EXISTS legal_users_user_id_organization_id_key;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'legal_users_user_org_role_key'
  ) THEN
    ALTER TABLE legal_users
      ADD CONSTRAINT legal_users_user_org_role_key UNIQUE (user_id, organization_id, role);
  END IF;
END $$;
