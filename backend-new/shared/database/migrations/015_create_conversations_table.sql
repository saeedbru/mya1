-- Create conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(20) NOT NULL CHECK (type IN ('direct', 'group')),
  name VARCHAR(255),
  avatar_url TEXT,
  participants TEXT[] NOT NULL,
  created_by UUID NOT NULL,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_message_at TIMESTAMP WITH TIME ZONE,
  last_message_preview TEXT
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_conversations_participants ON conversations USING GIN(participants);
CREATE INDEX IF NOT EXISTS idx_conversations_type ON conversations(type);
CREATE INDEX IF NOT EXISTS idx_conversations_created_by ON conversations(created_by);
CREATE INDEX IF NOT EXISTS idx_conversations_last_message_at ON conversations(last_message_at DESC);

-- Add comments
COMMENT ON TABLE conversations IS 'Stores conversation information for messaging';
COMMENT ON COLUMN conversations.type IS 'Type of conversation: direct or group';
COMMENT ON COLUMN conversations.participants IS 'Array of user IDs participating in the conversation';
COMMENT ON COLUMN conversations.settings IS 'Conversation settings like muted, archived, etc.';
