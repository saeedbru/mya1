-- Migration: Add foreign key constraint to sessions table
-- Description: Add foreign key constraint for sessions table

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_sessions_user_id'
    ) THEN
        ALTER TABLE sessions ADD CONSTRAINT fk_sessions_user_id 
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;
