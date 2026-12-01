-- Migration: Add performance indexes
-- Description: Add missing indexes for optimized query performance

-- Users table indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_type ON users(type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC) WHERE deleted_at IS NULL;

-- Projects table indexes
CREATE INDEX IF NOT EXISTS idx_projects_creator_id ON projects(creator_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_projects_visibility ON projects(visibility) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_projects_search ON projects USING GIN(search_vector) WHERE deleted_at IS NULL;

-- Activities table indexes
CREATE INDEX IF NOT EXISTS idx_activities_project_id ON activities(project_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_activities_creator_id ON activities(creator_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_activities_created_at ON activities(created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_activities_search ON activities USING GIN(search_vector) WHERE deleted_at IS NULL;

-- Posts table indexes
CREATE INDEX IF NOT EXISTS idx_posts_user_id ON posts(user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_posts_visibility ON posts(visibility) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts(created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_posts_pinned ON posts(pinned, created_at DESC) WHERE deleted_at IS NULL;

-- Resources table indexes
CREATE INDEX IF NOT EXISTS idx_resources_creator_id ON resources(creator_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_resources_status ON resources(status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_resources_type ON resources(type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_resources_created_at ON resources(created_at DESC) WHERE deleted_at IS NULL;

-- Messages table indexes
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);

-- Conversations table indexes
CREATE INDEX IF NOT EXISTS idx_conversations_participants ON conversations USING GIN(participants);
CREATE INDEX IF NOT EXISTS idx_conversations_created_at ON conversations(created_at DESC);

-- Inbox table indexes
CREATE INDEX IF NOT EXISTS idx_inbox_to_user_id ON inbox(to_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inbox_from_user_id ON inbox(from_user_id);
CREATE INDEX IF NOT EXISTS idx_inbox_type ON inbox(type);
CREATE INDEX IF NOT EXISTS idx_inbox_status ON inbox(status);

-- Comments table indexes
CREATE INDEX IF NOT EXISTS idx_comments_post_id ON comments(post_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_user_id ON comments(user_id);

-- Entity assignments table indexes
CREATE INDEX IF NOT EXISTS idx_entity_assignments_user_id ON entity_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_entity_assignments_entity ON entity_assignments(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_entity_assignments_status ON entity_assignments(status);

-- Password reset tokens indexes
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);

-- Sessions table indexes
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions(created_at DESC);
