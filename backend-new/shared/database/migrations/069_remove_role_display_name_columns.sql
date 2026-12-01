-- Migration: Remove role-specific display name columns from users table
-- Description: Drop client_display_name, architect_display_name, and contractor_display_name columns

ALTER TABLE users DROP COLUMN IF EXISTS client_display_name;
ALTER TABLE users DROP COLUMN IF EXISTS architect_display_name;
ALTER TABLE users DROP COLUMN IF EXISTS contractor_display_name;
