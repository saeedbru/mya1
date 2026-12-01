-- Migration: Fix unreplaced placeholders in inbox notifications
-- Description: Reconstruct notification messages using available database fields
-- for records that still contain unreplaced {{userName}}, {userName}, {{role}}, {role}, etc.
-- Note: item_id contains the entity ID, while resource_id/project_id/activity_id are not populated by notification creators.

BEGIN;

-- Fix resource assignment notifications
UPDATE inbox i
SET
  message = format(
    'User "%s" selected you as "%s" in resource "%s".',
    COALESCE(i.from_email, u.email, u.username, u.name, 'System'),
    i.role,
    COALESCE((SELECT r.title FROM resources r WHERE r.id = i.item_id), 'Untitled')
  ),
  message_fa = format(
    'کاربر "%s" شما را در منبع «%s» به عنوان «%s» انتخاب نموده است.',
    COALESCE(i.from_email, u.email, u.username, u.name, 'سیستم'),
    COALESCE((SELECT r.title FROM resources r WHERE r.id = i.item_id), 'بدون عنوان'),
    i.role
  )
FROM users u
WHERE i.type = 'resource'
  AND u.id = i.from_user_id
  AND (
    i.message LIKE '%{userName}%'
    OR i.message LIKE '%{{userName}}%'
    OR i.message LIKE '%{role}%'
    OR i.message LIKE '%{{role}}%'
    OR i.message LIKE '%{resourceName}%'
    OR i.message LIKE '%{{resourceName}}%'
  );

-- Fix project assignment notifications
UPDATE inbox i
SET
  message = format(
    'User "%s" selected you as "%s" in project "%s".',
    COALESCE(i.from_email, u.email, u.username, u.name, 'System'),
    i.role,
    COALESCE((SELECT p.title FROM projects p WHERE p.id = i.item_id), 'Untitled')
  ),
  message_fa = format(
    'کاربر "%s" شما را در پروژه «%s» به عنوان «%s» انتخاب نموده است.',
    COALESCE(i.from_email, u.email, u.username, u.name, 'سیستم'),
    COALESCE((SELECT p.title FROM projects p WHERE p.id = i.item_id), 'بدون عنوان'),
    i.role
  )
FROM users u
WHERE i.type = 'projectAssignment'
  AND u.id = i.from_user_id
  AND (
    i.message LIKE '%{userName}%'
    OR i.message LIKE '%{{userName}}%'
    OR i.message LIKE '%{role}%'
    OR i.message LIKE '%{{role}}%'
    OR i.message LIKE '%{projectName}%'
    OR i.message LIKE '%{{projectName}}%'
  );

-- Fix activity assignment notifications
UPDATE inbox i
SET
  message = format(
    'User "%s" selected you as "%s" in activity "%s".',
    COALESCE(i.from_email, u.email, u.username, u.name, 'System'),
    i.role,
    COALESCE((SELECT a.title FROM activities a WHERE a.id = i.item_id), 'Untitled')
  ),
  message_fa = format(
    'کاربر "%s" شما را در فعالیت «%s» به عنوان «%s» انتخاب نموده است.',
    COALESCE(i.from_email, u.email, u.username, u.name, 'سیستم'),
    COALESCE((SELECT a.title FROM activities a WHERE a.id = i.item_id), 'بدون عنوان'),
    i.role
  )
FROM users u
WHERE i.type = 'activity'
  AND u.id = i.from_user_id
  AND (
    i.message LIKE '%{userName}%'
    OR i.message LIKE '%{{userName}}%'
    OR i.message LIKE '%{role}%'
    OR i.message LIKE '%{{role}}%'
    OR i.message LIKE '%{activityName}%'
    OR i.message LIKE '%{{activityName}}%'
  );

-- Fix follow notifications
UPDATE inbox i
SET
  message = format(
    '%s started following you.',
    COALESCE(i.from_email, u.email, u.username, u.name, 'System')
  ),
  message_fa = format(
    '%s شما را دنبال کرد.',
    COALESCE(i.from_email, u.email, u.username, u.name, 'سیستم')
  )
FROM users u
WHERE i.type = 'follow'
  AND u.id = i.from_user_id
  AND (
    i.message LIKE '%{userName}%'
    OR i.message LIKE '%{{userName}}%'
  );

COMMIT;
