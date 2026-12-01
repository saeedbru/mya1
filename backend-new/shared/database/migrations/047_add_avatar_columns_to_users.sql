-- Migration: Add avatar columns to users table
-- Description: Add avatar and avatar_thumb columns for profile photo support

ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_thumb TEXT;
