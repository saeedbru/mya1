-- Migration: Add cover image column to users table
-- Description: Add cover_image_url column for user profile cover/banner image

ALTER TABLE users ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
COMMENT ON COLUMN users.cover_image_url IS 'User profile cover/banner image URL';
