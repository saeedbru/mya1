-- Migration: Create labor_rows table
-- Description: Time tracking / labor rows for projects and activities

CREATE TABLE IF NOT EXISTS labor_rows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
    assignment_id UUID,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    user_name VARCHAR(255),
    date DATE NOT NULL,
    hours DECIMAL(5,2) DEFAULT 0,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_labor_rows_project_id ON labor_rows(project_id);
CREATE INDEX IF NOT EXISTS idx_labor_rows_activity_id ON labor_rows(activity_id);
CREATE INDEX IF NOT EXISTS idx_labor_rows_user_id ON labor_rows(user_id);
CREATE INDEX IF NOT EXISTS idx_labor_rows_date ON labor_rows(date DESC);

COMMENT ON TABLE labor_rows IS 'Time tracking / labor rows for projects and activities';
COMMENT ON COLUMN labor_rows.hours IS 'Number of hours worked';
COMMENT ON COLUMN labor_rows.date IS 'Date the work was performed';
