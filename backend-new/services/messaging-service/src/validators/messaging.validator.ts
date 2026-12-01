import Joi from 'joi';

export const createMessageSchema = Joi.object({
  conversation_id: Joi.string().uuid().required(),
  content: Joi.string().max(10000).required(),
  message_type: Joi.string().valid('text', 'image', 'video', 'file', 'system').default('text'),
  metadata: Joi.object().default({}),
  reply_to_id: Joi.string().uuid().allow(null),
  attachments: Joi.array().items(
    Joi.object({
      filename: Joi.string().required(),
      url: Joi.string().uri().required(),
      file_type: Joi.string().valid('image', 'video', 'audio', 'document', 'archive').allow(null),
      file_size: Joi.number().integer().max(50 * 1024 * 1024).allow(null),
      mime_type: Joi.string().allow(null),
    })
  ).max(10).default([]),
});

export const updateMessageSchema = Joi.object({
  content: Joi.string().max(10000).allow(''),
  metadata: Joi.object().default({}),
});

export const createConversationSchema = Joi.object({
  type: Joi.string().valid('direct', 'group', 'channel').required(),
  name: Joi.string().max(255).allow('').when('type', {
    is: 'direct',
    then: Joi.optional(),
    otherwise: Joi.required(),
  }),
  avatar_url: Joi.string().uri().allow('').optional(),
  participants: Joi.array().items(Joi.string().uuid()).min(1).max(50).required(),
  settings: Joi.object({
    muted: Joi.boolean().optional(),
    archived: Joi.boolean().optional(),
    pinned: Joi.boolean().optional(),
    notifications_enabled: Joi.boolean().optional(),
  }).default({}),
});

export const updateConversationSchema = Joi.object({
  name: Joi.string().max(255).allow('').optional(),
  avatar_url: Joi.string().uri().allow('').optional(),
  participants: Joi.array().items(Joi.string().uuid()).max(50).optional(),
  settings: Joi.object().optional(),
  metadata: Joi.object().optional(),
});

export const searchMessagesSchema = Joi.object({
  query: Joi.string().min(1).max(500).required(),
  conversation_id: Joi.string().uuid().optional(),
  message_type: Joi.string().valid('text', 'image', 'video', 'file', 'system').optional(),
  sender_id: Joi.string().uuid().optional(),
  start_date: Joi.date().iso().optional(),
  end_date: Joi.date().iso().optional(),
  limit: Joi.number().integer().min(1).max(100).default(20),
  offset: Joi.number().integer().min(0).default(0),
});

export const addParticipantSchema = Joi.object({
  userId: Joi.string().uuid().required(),
  role: Joi.string().valid('admin', 'member').default('member'),
});

export const markReadSchema = Joi.object({
  messageId: Joi.string().uuid().required(),
});

export function sanitizeContent(content: string): string {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { JSDOM } = require('jsdom');
  const { window } = new JSDOM('<!DOCTYPE html><html><body></body></html>');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const DOMPurify = require('dompurify')(window);
  
  const purified = DOMPurify.sanitize(content, {
    ALLOWED_TAGS: ['b', 'i', 'u', 'strong', 'em', 'br', 'p'],
    ALLOWED_ATTR: [],
  });

  return purified;
}

export function validateAttachment(attachment: any): { isValid: boolean; error?: string } {
  if (!attachment.filename || attachment.filename.trim().length === 0) {
    return { isValid: false, error: 'Filename is required' };
  }

  if (!attachment.url || !isValidUrl(attachment.url)) {
    return { isValid: false, error: 'Valid URL is required' };
  }

  if (attachment.file_size && attachment.file_size > 50 * 1024 * 1024) {
    return { isValid: false, error: 'File size exceeds 50MB limit' };
  }

  const allowedMimeTypes = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'video/mp4', 'video/webm', 'video/quicktime',
    'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip', 'application/x-rar-compressed',
  ];

  if (attachment.mime_type && !allowedMimeTypes.some(type => attachment.mime_type.startsWith(type.split('/')[0]))) {
    return { isValid: false, error: 'Unsupported file type' };
  }

  return { isValid: true };
}

function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export default {
  createMessageSchema,
  updateMessageSchema,
  createConversationSchema,
  updateConversationSchema,
  searchMessagesSchema,
  addParticipantSchema,
  markReadSchema,
  sanitizeContent,
  validateAttachment,
};
