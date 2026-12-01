import Joi from 'joi';

export const uploadFileSchema = Joi.object({
  folder: Joi.string().max(255).optional().messages({
    'string.max': 'Folder name must not exceed 255 characters'
  }).custom((value, helpers) => {
    if (!value) return value;
    const sanitized = value.replace(/\.\./g, '').trim();
    if (!sanitized || sanitized.includes('..')) {
      return helpers.error('any.invalid', { message: 'Invalid folder name' });
    }
    const normalized = sanitized.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\//, '').replace(/\/$/, '');
    if (!normalized) {
      return helpers.error('any.invalid', { message: 'Invalid folder name' });
    }
    if (normalized === 'uploads' || normalized === 'media') {
      return helpers.error('any.invalid', { message: 'Reserved folder name' });
    }
    return normalized;
  }),
  project_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Project ID must be a valid UUID'
  }),
  activity_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Activity ID must be a valid UUID'
  }),
  resource_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Resource ID must be a valid UUID'
  }),
  generate_thumbnail: Joi.boolean().default(false).optional(),
  compress_image: Joi.boolean().default(false).optional(),
  optimize_video: Joi.boolean().default(false).optional(),
  storage_type: Joi.string().valid('local', 's3').default('local').optional().messages({
    'any.only': 'Storage type must be local or s3'
  }),
  is_public: Joi.boolean().default(false).optional()
});

export const processImageSchema = Joi.object({
  resize: Joi.object({
    width: Joi.number().positive().optional(),
    height: Joi.number().positive().optional(),
    fit: Joi.string().valid('cover', 'contain', 'fill', 'inside', 'outside').default('cover').optional()
  }).optional(),
  crop: Joi.object({
    x: Joi.number().min(0).required(),
    y: Joi.number().min(0).required(),
    width: Joi.number().positive().required(),
    height: Joi.number().positive().required()
  }).optional(),
  quality: Joi.number().min(1).max(100).optional().messages({
    'number.min': 'Quality must be between 1 and 100',
    'number.max': 'Quality must be between 1 and 100'
  }),
  format: Joi.string().valid('jpeg', 'png', 'webp', 'gif').optional().messages({
    'any.only': 'Format must be jpeg, png, webp, or gif'
  }),
  watermark: Joi.object({
    text: Joi.string().max(100).optional(),
    image: Joi.string().uri().optional(),
    position: Joi.string().valid('top-left', 'top-right', 'bottom-left', 'bottom-right', 'center').default('bottom-right').optional(),
    opacity: Joi.number().min(0).max(1).default(0.5).optional()
  }).optional()
});

export const processVideoSchema = Joi.object({
  format: Joi.string().valid('mp4', 'webm', 'mov', 'avi').optional().messages({
    'any.only': 'Format must be mp4, webm, mov, or avi'
  }),
  resolution: Joi.object({
    width: Joi.number().positive().required(),
    height: Joi.number().positive().required()
  }).optional(),
  bitrate: Joi.number().positive().optional().messages({
    'number.positive': 'Bitrate must be a positive number'
  }),
  fps: Joi.number().positive().optional().messages({
    'number.positive': 'FPS must be a positive number'
  }),
  codec: Joi.string().valid('h264', 'h265', 'vp8', 'vp9').optional().messages({
    'any.only': 'Codec must be h264, h265, vp8, or vp9'
  }),
  audio_codec: Joi.string().valid('aac', 'mp3', 'opus').optional().messages({
    'any.only': 'Audio codec must be aac, mp3, or opus'
  }),
  thumbnail_time: Joi.number().min(0).optional().messages({
    'number.min': 'Thumbnail time must be non-negative'
  }),
  generate_thumbnail: Joi.boolean().default(true).optional()
});

export const generateThumbnailSchema = Joi.object({
  width: Joi.number().positive().default(200).optional().messages({
    'number.positive': 'Width must be a positive number'
  }),
  height: Joi.number().positive().default(200).optional().messages({
    'number.positive': 'Height must be a positive number'
  })
});

export const idParamSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'ID must be a valid UUID',
    'any.required': 'ID is required'
  })
});

export const deleteFileSchema = idParamSchema;
export const updateFileSchema = idParamSchema;

export const getPresignedUrlSchema = Joi.object({
  expires_in: Joi.number().positive().max(86400).default(3600).optional().messages({
    'number.positive': 'Expires in must be a positive number',
    'number.max': 'Expires in must not exceed 86400 seconds (24 hours)'
  })
});

export const batchProcessSchema = Joi.object({
  media_ids: Joi.array().items(Joi.string().uuid()).min(1).max(10).required().messages({
    'array.min': 'At least one media ID is required',
    'array.max': 'Maximum 10 media IDs allowed',
    'any.required': 'Media IDs are required'
  }),
  operation: Joi.string().valid('generate_thumbnail', 'compress', 'resize').required().messages({
    'any.only': 'Operation must be generate_thumbnail, compress, or resize',
    'any.required': 'Operation is required'
  }),
  options: Joi.object().optional()
});

export const searchFilesSchema = Joi.object({
  query: Joi.object({
    file_type: Joi.string().valid('image', 'video', 'document', 'audio', 'other').optional(),
    mime_type: Joi.string().optional(),
    project_id: Joi.string().uuid().optional(),
    activity_id: Joi.string().uuid().optional(),
    uploaded_by: Joi.string().uuid().optional(),
    from_date: Joi.date().iso().optional(),
    to_date: Joi.date().iso().optional(),
    min_size: Joi.number().positive().optional(),
    max_size: Joi.number().positive().optional(),
    page: Joi.number().positive().default(1).optional(),
    limit: Joi.number().positive().max(100).default(20).optional()
  }).optional()
});
