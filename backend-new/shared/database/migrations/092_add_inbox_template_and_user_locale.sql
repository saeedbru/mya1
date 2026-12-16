-- Template-based inbox storage: rendered snapshot (message/message_fa) stays,
-- template_key + template_params allow re-rendering in the viewer's language.
-- title column already used by shared inbox writers; align schema with code.
ALTER TABLE inbox ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE inbox ADD COLUMN IF NOT EXISTS template_key VARCHAR(120);
ALTER TABLE inbox ADD COLUMN IF NOT EXISTS template_params JSONB;
ALTER TABLE inbox ADD COLUMN IF NOT EXISTS locale VARCHAR(5);

CREATE INDEX IF NOT EXISTS idx_inbox_template_key
    ON inbox(template_key) WHERE template_key IS NOT NULL;

-- Recipient language as the single source for email/push/inbox localization.
ALTER TABLE users ADD COLUMN IF NOT EXISTS locale VARCHAR(5) CHECK (locale IN ('fa', 'en'));

UPDATE users u
SET locale = (
    SELECT p.locale
    FROM pending_registrations p
    WHERE (p.email IS NOT NULL AND p.email <> '' AND LOWER(p.email) = LOWER(u.email))
       OR (p.phone IS NOT NULL AND p.phone <> '' AND p.phone = u.phone)
    ORDER BY p.created_at DESC
    LIMIT 1
)
WHERE EXISTS (
    SELECT 1
    FROM pending_registrations p
    WHERE (p.email IS NOT NULL AND p.email <> '' AND LOWER(p.email) = LOWER(u.email))
       OR (p.phone IS NOT NULL AND p.phone <> '' AND p.phone = u.phone)
);

UPDATE users u
SET locale = s.value ->> 'language'
FROM settings s
WHERE s.scope = 'user'
  AND s.user_id = u.id
  AND s.key = 'user_settings'
  AND u.locale IS NULL
  AND s.value ->> 'language' IN ('fa', 'en');
