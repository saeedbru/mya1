import { apiClient } from '@/utils/api';
import { getPostCoverImage } from '../../posts/utils/postMedia';

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name?: string;
  avatar_url?: string;
  participants: string[];
  created_by: string;
  created_at: string;
  updated_at: string;
  last_message_at?: string;
  last_message_preview?: string;
  unread_count?: number;
  settings?: Record<string, unknown>;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: 'text' | 'image' | 'file' | 'system';
  metadata?: Record<string, unknown>;
  attachments?: Array<{ filename: string; url: string; file_type?: string; file_size?: number; mime_type?: string }>;
  created_at: string;
  updated_at: string;
  read_by?: string[];
}

export interface ConversationUnreadSource {
  id: string;
  type: string;
  participants?: string[] | null;
  unread_count?: number;
  last_message_at?: string;
  updated_at?: string;
}

export function dedupeDirectConversations<T extends ConversationUnreadSource>(items: T[]): T[] {
  const newestFirst = [...items].sort((a, b) => {
    const aTime = new Date(a.last_message_at || a.updated_at || '').getTime() || 0;
    const bTime = new Date(b.last_message_at || b.updated_at || '').getTime() || 0;
    return bTime - aTime;
  });
  const seenPairs = new Set<string>();

  return newestFirst.filter((conversation) => {
    if (conversation.type !== 'direct' || !conversation.participants?.length) return true;
    const pairKey = [...conversation.participants].sort().join(':');
    if (seenPairs.has(pairKey)) return false;
    seenPairs.add(pairKey);
    return true;
  });
}

export function getTotalUnreadCount<T extends ConversationUnreadSource>(conversations: T[]): number {
  return dedupeDirectConversations(conversations).reduce((sum, c) => sum + (Number(c.unread_count) || 0), 0);
}

export interface ConversationsPage {
  conversations: Conversation[];
  totalUnreadCount: number;
  hasMore: boolean;
}

export const messagingService = {
  // Conversations
  async getConversations(options: { limit?: number; offset?: number } = {}): Promise<ConversationsPage> {
    const params = new URLSearchParams();
    if (options.limit) params.set('limit', String(options.limit));
    if (options.offset) params.set('offset', String(options.offset));
    const response = await apiClient.get(`/messaging/conversations?${params.toString()}`);
    return response.data;
  },

  async getConversation(id: string): Promise<Conversation> {
    const response = await apiClient.get(`/messaging/conversations/${id}`);
    return response.data;
  },

  async createConversation(data: {
    type: 'direct' | 'group';
    name?: string;
    avatar_url?: string;
    participants: string[];
  }): Promise<Conversation> {
    const response = await apiClient.post('/messaging/conversations', data);
    return response.data;
  },

  async updateConversation(id: string, data: Partial<Conversation>): Promise<Conversation> {
    const response = await apiClient.put(`/messaging/conversations/${id}`, data);
    return response.data;
  },

  async deleteConversation(id: string): Promise<void> {
    await apiClient.delete(`/messaging/conversations/${id}`);
  },

  async addParticipant(conversationId: string, userId: string): Promise<Conversation> {
    const response = await apiClient.post(`/messaging/conversations/${conversationId}/participants`, { userId });
    return response.data;
  },

  async removeParticipant(conversationId: string, userId: string): Promise<Conversation> {
    const response = await apiClient.delete(`/messaging/conversations/${conversationId}/participants`, {
      data: { userId }
    });
    return response.data;
  },

  // Messages
  async getMessages(conversationId: string, limit = 50, offset = 0): Promise<Message[]> {
    const response = await apiClient.get(
      `/messaging/conversations/${conversationId}/messages`,
      { params: { limit, offset } }
    );
    return response.data;
  },

  async getMessage(id: string): Promise<Message> {
    const response = await apiClient.get(`/messaging/messages/${id}`);
    return response.data;
  },

  async createMessage(data: {
    conversation_id: string;
    content: string;
    message_type?: 'text' | 'image' | 'file' | 'system';
  metadata?: Record<string, unknown>;
  }): Promise<Message> {
    const response = await apiClient.post('/messaging/messages', data);
    return response.data;
  },

  async updateMessage(id: string, data: Partial<Message>): Promise<Message> {
    const response = await apiClient.put(`/messaging/messages/${id}`, data);
    return response.data;
  },

  async deleteMessage(id: string): Promise<void> {
    await apiClient.delete(`/messaging/messages/${id}`);
  },

  async markAsRead(messageId: string): Promise<void> {
    await apiClient.post(`/messaging/messages/${messageId}/read`);
  },

  async markConversationAsRead(conversationId: string): Promise<void> {
    await apiClient.post(`/messaging/conversations/${conversationId}/read`);
  },

  async getUnreadCount(conversationId: string): Promise<{ count: number }> {
    const response = await apiClient.get(`/messaging/conversations/${conversationId}/unread`);
    return response.data;
  },

  async getOrCreateDirectConversation(otherUserId: string): Promise<Conversation> {
    const response = await apiClient.post('/messaging/conversations/direct', { userId: otherUserId });
    return response.data;
  },

  async createProductInquiryConversation(providerId: string, resourceId: string, resourceTitle: string): Promise<Conversation> {
    const conversation = await this.getOrCreateDirectConversation(providerId);
    const resourceTitleForMessage = (resourceTitle || '').trim() || 'a resource';
    const content = `Hi, I'm interested in "${resourceTitleForMessage}". Is it still available?`;
    await this.createMessage({
      conversation_id: conversation.id,
      content,
      message_type: 'text',
      metadata: { resourceId, inquiryType: 'product_inquiry' },
    });
    return conversation;
  },

  /**
   * Share a post with a user by sending it as a message in their direct chat.
   * Returns the conversation and message that were created.
   */
  async sharePostAsMessage(post: any, targetUserId: string): Promise<{ conversation: Conversation; message: Message }> {
    const conversation = await this.getOrCreateDirectConversation(targetUserId);

    const coverUrl = getPostCoverImage(post);
    const postSnippet = (post.content || post.content_en || post.content_fa || '').substring(0, 140);
    const authorName = post.authorName || post.authorUsername || 'Someone';

    const content = `📝 Shared a post by ${authorName}\n\n${postSnippet}${postSnippet.length >= 140 ? '...' : ''}`;

    const message = await this.createMessage({
      conversation_id: conversation.id,
      content,
      message_type: 'text',
      metadata: {
        sharedPostId: post.id,
        sharedPostAuthorId: post.authorId,
        sharedPostAuthorName: authorName,
        sharedPostCoverUrl: coverUrl,
        sharedPostSnippet: postSnippet,
        shareType: 'post_share',
      },
    });

    return { conversation, message };
  }
};
