-- Migration: Add foreign key constraint to password_reset_tokens table
-- Description: Add foreign key constraint for password reset tokens table

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_password_reset_user_id'
    ) THEN
        ALTER TABLE password_reset_tokens ADD CONSTRAINT fk_password_reset_user_id 
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;
