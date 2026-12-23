BEGIN;

-- Fix legacy legal-entity team assignment inbox notifications where role code "representative"
-- was stored as a raw English token in the human-readable message.
-- New notifications translate the role via translateRoleLabel; this backfills existing rows only.

UPDATE inbox
SET message = REPLACE(message, 'با نقش representative به تیم سازمانی', 'با نقش نماینده قانونی به تیم سازمانی')
WHERE type = 'teamAssignment'
  AND template_key = 'legal_entity_team_assignment'
  AND role = 'representative'
  AND message LIKE '%با نقش representative به تیم سازمانی%';

UPDATE inbox
SET message_fa = REPLACE(message_fa, 'با نقش representative به تیم سازمانی', 'با نقش نماینده قانونی به تیم سازمانی')
WHERE type = 'teamAssignment'
  AND template_key = 'legal_entity_team_assignment'
  AND role = 'representative'
  AND message_fa LIKE '%با نقش representative به تیم سازمانی%';

UPDATE inbox
SET message = REPLACE(message, 'added you to the legal entity team as representative', 'added you to the legal entity team as Legal Representative')
WHERE type = 'teamAssignment'
  AND template_key = 'legal_entity_team_assignment'
  AND role = 'representative'
  AND message LIKE '%added you to the legal entity team as representative%';

UPDATE inbox
SET message_fa = REPLACE(message_fa, 'added you to the legal entity team as representative', 'added you to the legal entity team as Legal Representative')
WHERE type = 'teamAssignment'
  AND template_key = 'legal_entity_team_assignment'
  AND role = 'representative'
  AND message_fa LIKE '%added you to the legal entity team as representative%';

COMMIT;
