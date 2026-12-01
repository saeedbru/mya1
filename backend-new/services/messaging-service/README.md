# Messaging Service

A1 Platform Messaging Service - Real-time messaging and conversations with WebSocket support.

## Architecture

The messaging service is built with Express.js and Socket.IO for real-time communication. It uses PostgreSQL for persistent storage and Redis for WebSocket session management and caching.

## Features

- Real-time messaging with WebSocket (Socket.IO)
- Direct, group, and channel conversations
- Message read receipts
- Typing indicators
- Message search with full-text search
- Soft delete for messages and conversations
- Message reactions (coming soon)
- File attachments support
- XSS sanitization
- Input validation with Joi
- Caching with Redis
- Comprehensive error handling

## API Endpoints

### Conversations

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/messaging/conversations` | Create a new conversation |
| GET | `/messaging/conversations` | Get user's conversations |
| GET | `/messaging/conversations/:id` | Get conversation by ID |
| GET | `/messaging/conversations/:id/participants` | Get conversation with participants |
| PUT | `/messaging/conversations/:id` | Update conversation |
| POST | `/messaging/conversations/:id/participants` | Add participant |
| DELETE | `/messaging/conversations/:id/participants` | Remove participant |
| DELETE | `/messaging/conversations/:id` | Delete conversation (soft delete) |
| POST | `/messaging/conversations/direct` | Get or create direct conversation |
| GET | `/messaging/conversations/search` | Search conversations |

### Messages

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/messaging/messages` | Send a message |
| GET | `/messaging/conversations/:conversationId/messages` | Get messages in conversation |
| GET | `/messaging/messages/:id` | Get message by ID |
| PUT | `/messaging/messages/:id` | Update message |
| DELETE | `/messaging/messages/:id` | Delete message (soft delete) |
| POST | `/messaging/messages/:id/read` | Mark message as read |
| POST | `/messaging/conversations/:conversationId/read` | Mark conversation as read |
| GET | `/messaging/conversations/:conversationId/unread` | Get unread count |
| GET | `/messaging/messages/search` | Search messages |
| GET | `/messaging/messages/history` | Get message history for user |

### Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Service health check |
| GET | `/health/websocket` | WebSocket status |

## WebSocket Events

### Client → Server

| Event | Data | Description |
|-------|------|-------------|
| `join-conversation` | `conversationId: string` | Join a conversation room |
| `leave-conversation` | `conversationId: string` | Leave a conversation room |
| `send-message` | `{ conversationId, content, messageType?, metadata?, replyToId? }` | Send a message |
| `typing-start` | `{ conversationId: string }` | Start typing indicator |
| `typing-stop` | `{ conversationId: string }` | Stop typing indicator |
| `mark-read` | `{ messageId: string, conversationId: string }` | Mark message as read |
| `mark-conversation-read` | `conversationId: string` | Mark all messages in conversation as read |

### Server → Client

| Event | Data | Description |
|-------|------|-------------|
| `connection` | `{ status, userId, timestamp }` | Connection established |
| `new-message` | `{ message, senderId, timestamp }` | New message received |
| `message-read` | `{ messageId, userId, timestamp }` | Message read by user |
| `conversation-read` | `{ conversationId, userId, timestamp }` | Conversation marked as read |
| `user-typing` | `{ userId, conversationId, isTyping, timestamp }` | User started typing |
| `user-stopped-typing` | `{ userId, conversationId, isTyping, timestamp }` | User stopped typing |
| `user-status` | `{ userId, status, timestamp }` | User presence status change |
| `joined-conversation` | `{ conversationId }` | Successfully joined conversation |
| `error` | `{ message, error? }` | Error occurred |

## Database Schema

### conversations
- `id` UUID PRIMARY KEY
- `type` VARCHAR(20) - 'direct', 'group', or 'channel'
- `name` VARCHAR(255) - optional group name
- `avatar_url` TEXT - optional avatar
- `participants` UUID[] - array of participant user IDs
- `created_by` UUID - creator user ID
- `settings` JSONB - conversation settings
- `metadata` JSONB - additional metadata
- `last_message_at` TIMESTAMP
- `last_message_preview` TEXT
- `deleted_at` TIMESTAMP - soft delete
- `created_at` TIMESTAMP
- `updated_at` TIMESTAMP

### messages
- `id` UUID PRIMARY KEY
- `conversation_id` UUID - references conversations
- `sender_id` UUID - sender user ID
- `content` TEXT - message content
- `message_type` VARCHAR(20) - 'text', 'image', 'video', 'file', 'system'
- `metadata` JSONB - additional metadata
- `read_by` UUID[] - array of user IDs who read the message
- `reply_to_id` UUID - references parent message
- `edited_at` TIMESTAMP
- `deleted_at` TIMESTAMP - soft delete
- `created_at` TIMESTAMP
- `updated_at` TIMESTAMP

### message_attachments
- `id` UUID PRIMARY KEY
- `message_id` UUID - references messages
- `filename` VARCHAR(255)
- `url` VARCHAR(500)
- `file_type` VARCHAR(50)
- `file_size` INTEGER
- `mime_type` VARCHAR(100)
- `created_at` TIMESTAMP

### message_read_receipts
- `id` UUID PRIMARY KEY
- `message_id` UUID - references messages
- `user_id` UUID - user who read the message
- `read_at` TIMESTAMP
- UNIQUE(message_id, user_id)

### conversation_participants
- `id` UUID PRIMARY KEY
- `conversation_id` UUID - references conversations
- `user_id` UUID - participant user ID
- `role` VARCHAR(20) - 'admin' or 'member'
- `joined_at` TIMESTAMP
- `last_read_at` TIMESTAMP
- UNIQUE(conversation_id, user_id)

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MESSAGING_SERVICE_PORT` | Service port | `3004` |
| `DATABASE_URL` | PostgreSQL connection string | - |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `JWT_SECRET` | JWT secret for token verification | - |
| `CORS_ORIGIN` | Allowed CORS origins | `http://localhost:3007,http://localhost:3000` |
| `NODE_ENV` | Environment | `development` |

## Installation

```bash
cd backend-new/services/messaging-service
npm install
```

## Development

```bash
npm run dev
```

## Testing

```bash
npm run test:unit
```

## Docker

```bash
docker-compose up messaging-service
```

## Performance

- Cursor-based pagination for messages
- Max 100 messages per request
- Message retention policy: 90 days default
- Redis caching for conversations and unread counts
- Database indexes for optimal query performance

## Security

- JWT authentication for all endpoints
- Input sanitization (XSS prevention)
- SQL injection prevention (parameterized queries)
- Rate limiting per user/IP
- Message content validation
- Audit logging for sensitive actions

## Error Handling

All errors follow a consistent format:

```json
{
  "error": "ERROR_CODE",
  "message": "Human readable error message",
  "requestId": "unique-request-id"
}
```

Common error codes:
- `UNAUTHORIZED` - No or invalid authentication token
- `FORBIDDEN` - Insufficient permissions
- `NOT_FOUND` - Resource not found
- `VALIDATION_ERROR` - Invalid input data
- `BAD_REQUEST` - Invalid request
- `INTERNAL_SERVER_ERROR` - Server error
