-- Migration: Fix inbox notification translations
-- Description: Correct entity type labels in existing inbox notifications and align message_fa with message

-- Fix activity notifications that incorrectly mention "project"
UPDATE inbox
SET
  message = REPLACE(REPLACE(message, 'in project', 'in activity'), 'در پروژه', 'در فعالیت'),
  message_fa = REPLACE(REPLACE(message_fa, 'in project', 'in activity'), 'در پروژه', 'در فعالیت')
WHERE type = 'activity'
  AND (message LIKE '%project%' OR message LIKE '%پروژه%');

-- Fix resource notifications that incorrectly mention "project"
UPDATE inbox
SET
  message = REPLACE(REPLACE(message, 'in project', 'in resource'), 'در پروژه', 'در منبع'),
  message_fa = REPLACE(REPLACE(message_fa, 'in project', 'in resource'), 'در پروژه', 'در منبع')
WHERE type = 'resource'
  AND (message LIKE '%project%' OR message LIKE '%پروژه%');
