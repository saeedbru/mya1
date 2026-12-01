-- Migration: Add description column to documents table

ALTER TABLE documents ADD COLUMN IF NOT EXISTS description TEXT;
