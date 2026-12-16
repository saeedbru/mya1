import Joi from 'joi';

export const createInboxItemSchema = Joi.object({
  type: Joi.string().valid('activity', 'project', 'resource', 'projectAssignment', 'follow', 'activityProjectLink', 'role_assignment', 'dm', 'invitation', 'notification', 'request', 'conversation').required(),
  role: Joi.string().max(100).optional(),
  item_id: Joi.string().uuid().allow(null).optional(),
  to_email: Joi.string().email().allow(null).optional(),
  to_user_id: Joi.string().uuid().required(),
  from_email: Joi.string().email().allow(null).optional(),
  from_user_id: Joi.string().uuid().allow(null).optional(),
  message: Joi.string().max(5000).optional(),
  message_fa: Joi.string().max(5000).optional(),
  masking: Joi.string().valid('public', 'private', 'rejected').default('private'),
  meta: Joi.object().default({}),
  content_name: Joi.string().max(500).optional(),
  legal_user_name: Joi.string().max(500).optional(),
  roles: Joi.array().items(Joi.string()).optional(),
  project_id: Joi.string().uuid().allow(null).optional(),
  activity_id: Joi.string().uuid().allow(null).optional(),
  resource_id: Joi.string().uuid().allow(null).optional(),
  title: Joi.string().max(500).optional(),
  template_key: Joi.string().max(120).optional(),
  template_params: Joi.object().optional(),
  locale: Joi.string().valid('fa', 'en').optional(),
});

export const updateInboxItemSchema = Joi.object({
  message: Joi.string().max(5000).optional(),
  message_fa: Joi.string().max(5000).optional(),
  masking: Joi.string().valid('public', 'private', 'rejected').optional(),
  meta: Joi.object().optional(),
  role: Joi.string().max(100).optional(),
});

export const markReadSchema = Joi.object({});

export const followUserSchema = Joi.object({
  userId: Joi.string().uuid().required(),
});

export const followListQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(20),
  offset: Joi.number().integer().min(0).default(0),
});

export default {
  createInboxItemSchema,
  updateInboxItemSchema,
  markReadSchema,
  followUserSchema,
  followListQuerySchema,
};
