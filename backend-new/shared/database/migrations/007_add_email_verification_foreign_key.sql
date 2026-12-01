-- Migration: Add foreign key constraint to email_verification_tokens table
-- Description: Add foreign key constraint for email verification tokens table

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_email_verification_user_id'
    ) THEN
        ALTER TABLE email_verification_tokens ADD CONSTRAINT fk_email_verification_user_id 
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;
