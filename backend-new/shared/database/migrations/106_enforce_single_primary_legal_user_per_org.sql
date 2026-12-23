-- 106_enforce_single_primary_legal_user_per_org.sql
-- Enforce the business rule: an entity (organization) may have at most one primary/main-role user at a time.
-- 1) Demote accidental duplicates, keeping the legal-entity owner row when present, otherwise the earliest.
WITH ranked AS (
  SELECT lu.id,
         ROW_NUMBER() OVER (
           PARTITION BY lu.organization_id
           ORDER BY CASE
                      WHEN EXISTS (
                        SELECT 1
                        FROM users u
                        WHERE u.id = lu.user_id
                          AND u.organization_id = lu.organization_id
                          AND u.type = 'legal'
                          AND u.deleted_at IS NULL
                      ) THEN 0
                      ELSE 1
                    END,
                    lu.created_at ASC NULLS LAST,
                    lu.id ASC
         ) AS rn
  FROM legal_users lu
  WHERE lu.is_primary = true
)
UPDATE legal_users
SET is_primary = false,
    updated_at = NOW()
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- 2) Prevent future duplicates at the database level.
CREATE UNIQUE INDEX IF NOT EXISTS idx_legal_users_one_primary_per_org
  ON legal_users (organization_id)
  WHERE is_primary = true;
