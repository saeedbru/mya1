-- Migration: Remove project_stakeholders table
-- Description: Drop the project_stakeholders table as stakeholder functionality is removed

DROP TABLE IF EXISTS project_stakeholders CASCADE;