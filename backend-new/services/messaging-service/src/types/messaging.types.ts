export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: MessageType;
  metadata?: Record<string, any>;
  attachments?: MessageAttachment[];
  read_by?: string[];
  reply_to_id?: string;
  edited_at?: Date;
  deleted_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  filename: string;
  url: string;
  file_type?: string;
  file_size?: number;
  mime_type?: string;
  created_at: Date;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  name?: string;
  avatar_url?: string;
  participants: string[];
  created_by: string;
  settings?: ConversationSettings;
  metadata?: Record<string, any>;
  last_message_at?: Date;
  last_message_preview?: string;
  deleted_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface ConversationSettings {
  muted?: boolean;
  archived?: boolean;
  pinned?: boolean;
  notifications_enabled?: boolean;
}

export interface ConversationParticipant {
  id: string;
  conversation_id: string;
  user_id: string;
  role: ParticipantRole;
  joined_at: Date;
  last_read_at?: Date;
}

export interface MessageReadReceipt {
  id: string;
  message_id: string;
  user_id: string;
  read_at: Date;
}

export interface CreateConversationData {
  type: ConversationType;
  name?: string;
  avatar_url?: string;
  participants: string[];
  settings?: ConversationSettings;
}

export interface CreateMessageData {
  conversation_id: string;
  content: string;
  message_type?: MessageType;
  metadata?: Record<string, any>;
  reply_to_id?: string;
  attachments?: Omit<MessageAttachment, 'id' | 'message_id' | 'created_at'>[];
}

export interface UpdateMessageData {
  content?: string;
  metadata?: Record<string, any>;
}

export interface UpdateConversationData {
  name?: string;
  avatar_url?: string;
  participants?: string[];
  settings?: ConversationSettings;
  metadata?: Record<string, any>;
}

export interface ConversationWithUnread extends Conversation {
  unread_count?: number;
  last_message?: Message;
}

export interface WebSocketMessage {
  type: WebSocketMessageType;
  data: any;
  conversation_id?: string;
  sender_id?: string;
  timestamp: Date;
}

export interface TypingIndicator {
  conversation_id: string;
  user_id: string;
  is_typing: boolean;
}

export interface PresenceStatus {
  user_id: string;
  status: UserPresenceStatus;
  last_seen?: Date;
}

export interface MessageSearchFilters {
  query: string;
  conversation_id?: string;
  message_type?: MessageType;
  sender_id?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  message: Message;
  conversation: Conversation;
  highlight?: string;
}

export type MessageType = 'text' | 'image' | 'video' | 'file' | 'system';
export type ConversationType = 'direct' | 'group' | 'channel';
export type ParticipantRole = 'admin' | 'member';
export type UserPresenceStatus = 'online' | 'offline' | 'away' | 'busy';
export type WebSocketMessageType = 'message' | 'typing' | 'read_receipt' | 'presence' | 'error' | 'reaction';
