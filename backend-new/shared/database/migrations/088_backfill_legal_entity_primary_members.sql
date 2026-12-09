-- Ensure existing legal accounts have an organization and a primary team member.
INSERT INTO organizations (name, legal_name, email, phone, type, metadata)
SELECT COALESCE(NULLIF(u.name, ''), u.username),
       COALESCE(NULLIF(u.name, ''), u.username),
       u.email,
       u.phone,
       'company',
       jsonb_build_object('sourceUserId', u.id::text)
FROM users u
WHERE u.type = 'legal'
  AND u.organization_id IS NULL
  AND u.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM organizations o WHERE o.metadata->>'sourceUserId' = u.id::text
  );

UPDATE users u
SET organization_id = o.id,
    is_legal_representative = true
FROM organizations o
WHERE u.type = 'legal'
  AND u.organization_id IS NULL
  AND u.deleted_at IS NULL
  AND o.metadata->>'sourceUserId' = u.id::text;

INSERT INTO legal_users (user_id, organization_id, role, is_primary)
SELECT DISTINCT ON (u.organization_id) u.id, u.organization_id, 'representative', true
FROM users u
WHERE u.type = 'legal'
  AND u.organization_id IS NOT NULL
  AND u.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM legal_users lu
    WHERE lu.organization_id = u.organization_id AND lu.is_primary = true
  )
ORDER BY u.organization_id, u.created_at ASC
ON CONFLICT (user_id, organization_id) DO UPDATE
SET role = EXCLUDED.role,
    is_primary = true,
    updated_at = NOW();
