import Joi from 'joi';

export const createProjectSchema = Joi.object({
  projectname: Joi.string().min(3).max(255).required().messages({
    'string.empty': 'Project name cannot be empty',
    'string.min': 'Project name must be at least 3 characters long',
    'string.max': 'Project name must not exceed 255 characters',
    'any.required': 'Project name is required'
  }),
  description: Joi.alternatives().try(
    Joi.string().max(5000),
    Joi.object()
  ).optional().messages({
    'string.max': 'Description must not exceed 5000 characters'
  }),
  visibility: Joi.string().valid('public', 'private', 'hidden').default('private').messages({
    'any.only': 'Visibility must be public, private, or hidden'
  }),
  planned_start_date: Joi.date().iso().optional().messages({
    'date.format': 'Planned start date must be a valid ISO date'
  }),
  planned_finish_date: Joi.date().iso().greater(Joi.ref('planned_start_date')).optional().messages({
    'date.format': 'Planned finish date must be a valid ISO date',
    'date.greater': 'Planned finish date must be after planned start date'
  }),
  budget: Joi.number().positive().optional().messages({
    'number.positive': 'Budget must be a positive number'
  }),
  currency: Joi.string().length(3).default('USD').optional().messages({
    'string.length': 'Currency must be a 3-letter code (e.g., USD)'
  }),
  location_lat: Joi.number().min(-90).max(90).optional().allow(null).messages({
    'number.base': 'Latitude must be a number',
    'number.min': 'Latitude must be between -90 and 90',
    'number.max': 'Latitude must be between -90 and 90'
  }),
  location_lng: Joi.number().min(-180).max(180).optional().allow(null).messages({
    'number.base': 'Longitude must be a number',
    'number.min': 'Longitude must be between -180 and 180',
    'number.max': 'Longitude must be between -180 and 180'
  }),
  location_address: Joi.string().max(500).optional().allow('').allow(null).messages({
    'string.empty': 'Address cannot be empty',
    'string.max': 'Address must not exceed 500 characters'
  }),
  project_domain: Joi.string().max(100).optional().allow('').messages({
    'string.max': 'Project domain must not exceed 100 characters'
  }),
  team: Joi.array().items(
    Joi.object({
      id: Joi.string().optional(),
      userId: Joi.string().optional(),
      name: Joi.string().optional(),
      role: Joi.string().optional(),
      displayRole: Joi.string().optional().allow(''),
      category: Joi.string().optional(),
      assignment: Joi.object({
        masking: Joi.string().optional(),
        targetUserId: Joi.string().optional(),
        createdAt: Joi.string().optional(),
        updatedAt: Joi.string().optional()
      }).optional()
    })
  ).optional(),
  schedule: Joi.object({
    plannedStartDate: Joi.date().iso().optional().messages({
      'date.format': 'Planned start date must be a valid ISO date'
    }),
    plannedFinishDate: Joi.date().iso().optional().messages({
      'date.format': 'Planned finish date must be a valid ISO date'
    }),
    milestones: Joi.array().items(
      Joi.object({
        id: Joi.string().optional(),
        name: Joi.string().optional(),
        title: Joi.string().optional(),
        plannedDate: Joi.date().iso().optional().allow('').allow(null).messages({
          'date.format': 'Planned date must be a valid ISO date'
        }),
        endDate: Joi.date().iso().optional().allow('').allow(null).messages({
          'date.format': 'End date must be a valid ISO date'
        }),
        date: Joi.date().iso().optional().allow('').allow(null).messages({
          'date.format': 'Date must be a valid ISO date'
        })
      })
    ).optional()
  }).optional()
});

export const updateProjectSchema = Joi.object({
  projectname: Joi.string().min(3).max(255).optional().messages({
    'string.min': 'Project name must be at least 3 characters long',
    'string.max': 'Project name must not exceed 255 characters'
  }),
  description: Joi.alternatives().try(
    Joi.string().max(5000),
    Joi.object()
  ).optional().messages({
    'string.max': 'Description must not exceed 5000 characters'
  }),
  visibility: Joi.string().valid('public', 'private', 'hidden').optional().messages({
    'any.only': 'Visibility must be public, private, or hidden'
  }),
  status: Joi.string().valid('draft', 'active', 'completed', 'archived').optional().messages({
    'any.only': 'Status must be draft, active, completed, or archived'
  }),
  planned_start_date: Joi.date().iso().optional().messages({
    'date.format': 'Planned start date must be a valid ISO date'
  }),
  planned_finish_date: Joi.date().iso().optional().messages({
    'date.format': 'Planned finish date must be a valid ISO date'
  }),
  actual_start_date: Joi.date().iso().optional().messages({
    'date.format': 'Actual start date must be a valid ISO date'
  }),
  actual_finish_date: Joi.date().iso().optional().messages({
    'date.format': 'Actual finish date must be a valid ISO date'
  }),
  budget: Joi.number().positive().optional().messages({
    'number.positive': 'Budget must be a positive number'
  }),
  currency: Joi.string().length(3).optional().messages({
    'string.length': 'Currency must be a 3-letter code (e.g., USD)'
  }),
  location_lat: Joi.number().min(-90).max(90).optional().allow(null).messages({
    'number.base': 'Latitude must be a number',
    'number.min': 'Latitude must be between -90 and 90',
    'number.max': 'Latitude must be between -90 and 90'
  }),
  location_lng: Joi.number().min(-180).max(180).optional().allow(null).messages({
    'number.base': 'Longitude must be a number',
    'number.min': 'Longitude must be between -180 and 180',
    'number.max': 'Longitude must be between -180 and 180'
  }),
  location_address: Joi.string().max(500).optional().allow('').allow(null).messages({
    'string.empty': 'Address cannot be empty',
    'string.max': 'Address must not exceed 500 characters'
  }),
  cover_image_url: Joi.string().allow('', null).optional(),
  project_domain: Joi.string().max(100).optional().allow('').messages({
    'string.max': 'Project domain must not exceed 100 characters'
  }),
  team: Joi.array().items(
    Joi.object({
      id: Joi.string().optional(),
      userId: Joi.string().optional(),
      name: Joi.string().optional(),
      role: Joi.string().optional(),
      displayRole: Joi.string().optional().allow(''),
      category: Joi.string().optional(),
      assignment: Joi.object({
        masking: Joi.string().optional(),
        targetUserId: Joi.string().optional(),
        createdAt: Joi.string().optional(),
        updatedAt: Joi.string().optional()
      }).optional()
    })
  ).optional(),
  schedule: Joi.object({
    plannedStartDate: Joi.date().iso().optional().messages({
      'date.format': 'Planned start date must be a valid ISO date'
    }),
    plannedFinishDate: Joi.date().iso().optional().messages({
      'date.format': 'Planned finish date must be a valid ISO date'
    }),
    milestones: Joi.array().items(
      Joi.object({
        id: Joi.string().optional(),
        name: Joi.string().optional(),
        title: Joi.string().optional(),
        plannedDate: Joi.date().iso().optional().allow('').allow(null).messages({
          'date.format': 'Planned date must be a valid ISO date'
        }),
        endDate: Joi.date().iso().optional().allow('').allow(null).messages({
          'date.format': 'End date must be a valid ISO date'
        }),
        date: Joi.date().iso().optional().allow('').allow(null).messages({
          'date.format': 'Date must be a valid ISO date'
        })
      })
    ).optional(),
    tasks: Joi.array().items(
      Joi.object({
        id: Joi.string().optional(),
        name: Joi.string().optional(),
        wbsId: Joi.string().optional(),
        startDate: Joi.string().optional(),
        endDate: Joi.string().optional(),
        plannedDate: Joi.string().optional(),
        actualDate: Joi.string().optional(),
        status: Joi.string().optional(),
        notes: Joi.string().optional(),
        assignees: Joi.array().items(Joi.string()).optional()
      })
    ).optional(),
    activityMilestoneMap: Joi.object().optional(),
    activityDateMap: Joi.object().optional()
  }).optional(),
  activities: Joi.array().items(
    Joi.object({
      id: Joi.string().optional(),
      schedule: Joi.object({
        plannedStartDate: Joi.date().iso().optional().messages({
          'date.format': 'Planned start date must be a valid ISO date'
        }),
        plannedFinishDate: Joi.date().iso().optional().messages({
          'date.format': 'Planned finish date must be a valid ISO date'
        }),
        actualStartDate: Joi.date().iso().optional().messages({
          'date.format': 'Actual start date must be a valid ISO date'
        }),
        actualFinishDate: Joi.date().iso().optional().messages({
          'date.format': 'Actual finish date must be a valid ISO date'
        })
      }).optional()
    })
  ).optional(),
  documents: Joi.array().items(
    Joi.object({
      id: Joi.string().optional(),
      title: Joi.string().optional(),
      description: Joi.string().optional().allow(null),
      file: Joi.string().optional(),
      url: Joi.string().optional(),
      fileName: Joi.string().optional(),
      fileSize: Joi.number().optional(),
      uploadedBy: Joi.string().optional(),
      uploadedAt: Joi.string().optional(),
      status: Joi.string().optional(),
      visibility: Joi.string().valid('public', 'private', 'restricted', 'hidden').optional()
    })
  ).optional()
});

export const createActivitySchema = Joi.object({
  title: Joi.string().min(1).max(255).optional().messages({
    'string.min': 'Activity name cannot be empty',
    'string.max': 'Activity name must not exceed 255 characters'
  }),
  project_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Project ID must be a valid UUID'
  }),
  projectID: Joi.string().uuid().optional().messages({
    'string.guid': 'Project ID must be a valid UUID'
  }),
  description: Joi.alternatives().try(
    Joi.string().max(5000),
    Joi.object()
  ).optional().messages({
    'string.max': 'Description must not exceed 5000 characters'
  }),
  visibility: Joi.string().valid('public', 'private', 'hidden').default('private').messages({
    'any.only': 'Visibility must be public, private, or hidden'
  }),
  planned_start_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
    'string.pattern.base': 'Planned start date must be a valid date (YYYY-MM-DD)'
  }),
  planned_finish_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
    'string.pattern.base': 'Planned finish date must be a valid date (YYYY-MM-DD)'
  }),
  parent_activity_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Parent activity ID must be a valid UUID'
  }),
  location_lat: Joi.number().min(-90).max(90).optional().allow(null).messages({
    'number.base': 'Latitude must be a number',
    'number.min': 'Latitude must be between -90 and 90',
    'number.max': 'Latitude must be between -90 and 90'
  }),
  location_lng: Joi.number().min(-180).max(180).optional().allow(null).messages({
    'number.base': 'Longitude must be a number',
    'number.min': 'Longitude must be between -180 and 180',
    'number.max': 'Longitude must be between -180 and 180'
  }),
  location_address: Joi.string().max(500).optional().allow('').messages({
    'string.empty': 'Address cannot be empty',
    'string.max': 'Address must not exceed 500 characters'
  }),
  coordinator: Joi.string().optional().messages({
    'string.guid': 'Coordinator email is invalid'
  }),
  coordinator_id: Joi.string().optional().messages({
    'string.guid': 'Coordinator ID must be a valid UUID'
  }),
  start_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
    'string.pattern.base': 'Start date must be a valid date (YYYY-MM-DD)'
  }),
  finish_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
    'string.pattern.base': 'Finish date must be a valid date (YYYY-MM-DD)'
  }),
  schedule: Joi.object({
    plannedStartDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
      'string.pattern.base': 'Planned start date must be a valid date (YYYY-MM-DD)'
    }),
    plannedFinishDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
      'string.pattern.base': 'Planned finish date must be a valid date (YYYY-MM-DD)'
    }),
    actualStartDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
      'string.pattern.base': 'Actual start date must be a valid date (YYYY-MM-DD)'
    }),
    actualFinishDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
      'string.pattern.base': 'Actual finish date must be a valid date (YYYY-MM-DD)'
    })
  }).optional()
});

export const updateActivitySchema = Joi.object({
  title: Joi.string().min(3).max(255).optional().messages({
    'string.min': 'Title must be at least 3 characters long',
    'string.max': 'Title must not exceed 255 characters'
  }),
  description: Joi.alternatives().try(
    Joi.string().max(5000),
    Joi.object()
  ).optional().messages({
    'string.max': 'Description must not exceed 5000 characters'
  }),
  visibility: Joi.string().valid('public', 'private', 'hidden').optional().messages({
    'any.only': 'Visibility must be public, private, or hidden'
  }),
  status: Joi.string().valid('draft', 'active', 'completed', 'archived').optional().messages({
    'any.only': 'Status must be draft, active, completed, or archived'
  }),
  planned_start_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
    'string.pattern.base': 'Planned start date must be a valid date (YYYY-MM-DD)'
  }),
  planned_finish_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
    'string.pattern.base': 'Planned finish date must be a valid date (YYYY-MM-DD)'
  }),
  actual_start_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
    'string.pattern.base': 'Actual start date must be a valid date (YYYY-MM-DD)'
  }),
  actual_finish_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
    'string.pattern.base': 'Actual finish date must be a valid date (YYYY-MM-DD)'
  }),
  parent_activity_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Parent activity ID must be a valid UUID'
  }),
  location_lat: Joi.number().min(-90).max(90).optional().messages({
    'number.min': 'Latitude must be between -90 and 90',
    'number.max': 'Latitude must be between -90 and 90'
  }),
  location_lng: Joi.number().min(-180).max(180).optional().messages({
    'number.min': 'Longitude must be between -180 and 180',
    'number.max': 'Longitude must be between -180 and 180'
  }),
  location_address: Joi.string().max(500).optional().messages({
    'string.max': 'Address must not exceed 500 characters'
  }),
  cover_image_url: Joi.string().allow('', null).optional(),
  schedule: Joi.object({
    plannedStartDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
      'string.pattern.base': 'Planned start date must be a valid date (YYYY-MM-DD)'
    }),
    plannedFinishDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
      'string.pattern.base': 'Planned finish date must be a valid date (YYYY-MM-DD)'
    }),
    actualStartDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
      'string.pattern.base': 'Actual start date must be a valid date (YYYY-MM-DD)'
    }),
    actualFinishDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('').allow(null).messages({
      'string.pattern.base': 'Actual finish date must be a valid date (YYYY-MM-DD)'
    })
  }).optional()
});

export const createResourceSchema = Joi.object({
  title: Joi.string().min(3).max(255).required().messages({
    'string.min': 'Title must be at least 3 characters long',
    'string.max': 'Title must not exceed 255 characters',
    'any.required': 'Title is required'
  }),
  description: Joi.string().max(5000).optional().messages({
    'string.max': 'Description must not exceed 5000 characters'
  }),
  type: Joi.string().max(50).optional().allow('').messages({
    'string.base': 'Type must be a valid string',
    'string.max': 'Type must not exceed 50 characters'
  }),
  visibility: Joi.string().valid('public', 'private', 'hidden').default('private').messages({
    'any.only': 'Visibility must be public, private, or hidden'
  }),
  file_url: Joi.string().optional().messages({
    'string.uri': 'File URL must be a valid URI'
  }),
  external_url: Joi.string().optional().messages({
    'string.uri': 'External URL must be a valid URI'
  }),
  project_id: Joi.string().uuid().optional().allow(null).messages({
    'string.guid': 'Project ID must be a valid UUID'
  }),
  activity_id: Joi.string().uuid().optional().allow(null).messages({
    'string.guid': 'Activity ID must be a valid UUID'
  }),
  servicename: Joi.string().max(255).optional().allow(null).messages({
    'string.max': 'Service name must not exceed 255 characters'
  }),
  provider: Joi.string().max(255).optional().allow(null).messages({
    'string.max': 'Provider must not exceed 255 characters'
  }),
  offered_count: Joi.number().integer().min(0).default(1).messages({
    'number.base': 'Offered count must be a number',
    'number.min': 'Offered count cannot be negative'
  }),
  sold_count: Joi.number().integer().min(0).default(0).messages({
    'number.base': 'Sold count must be a number',
    'number.min': 'Sold count cannot be negative'
  }),
  available_count: Joi.number().integer().min(0).default(1).messages({
    'number.base': 'Available count must be a number',
    'number.min': 'Available count cannot be negative'
  }),
  isDeliverable: Joi.boolean().optional().messages({
    'boolean.base': 'isDeliverable must be a boolean'
  })
});

export const updateResourceSchema = Joi.object({
  title: Joi.string().min(3).max(255).optional().messages({
    'string.min': 'Title must be at least 3 characters long',
    'string.max': 'Title must not exceed 255 characters'
  }),
  description: Joi.string().max(5000).optional().messages({
    'string.max': 'Description must not exceed 5000 characters'
  }),
  type: Joi.string().max(50).optional().allow('').messages({
    'string.base': 'Type must be a valid string',
    'string.max': 'Type must not exceed 50 characters'
  }),
  visibility: Joi.string().valid('public', 'private', 'hidden').optional().messages({
    'any.only': 'Visibility must be public, private, or hidden'
  }),
  status: Joi.string().valid('draft', 'active', 'completed', 'archived').optional().messages({
    'any.only': 'Status must be draft, active, completed, or archived'
  }),
  file_url: Joi.string().optional().messages({
    'string.uri': 'File URL must be a valid URI'
  }),
  external_url: Joi.string().optional().messages({
    'string.uri': 'External URL must be a valid URI'
  }),
  project_id: Joi.string().uuid().optional().allow(null).messages({
    'string.guid': 'Project ID must be a valid UUID'
  }),
  activity_id: Joi.string().uuid().optional().allow(null).messages({
    'string.guid': 'Activity ID must be a valid UUID'
  }),
  cover_image_url: Joi.string().allow('', null).optional(),
  servicename: Joi.string().max(255).optional().allow(null).messages({
    'string.max': 'Service name must not exceed 255 characters'
  }),
  provider: Joi.string().max(255).optional().allow(null).messages({
    'string.max': 'Provider must not exceed 255 characters'
  }),
  metadata: Joi.object().optional().messages({
    'object.base': 'Metadata must be an object'
  })
});

export const updateVisibilitySchema = Joi.object({
  visibility: Joi.string().valid('public', 'private', 'hidden').required().messages({
    'any.only': 'Visibility must be public, private, or hidden',
    'any.required': 'Visibility is required'
  })
});

export const addTeamMemberSchema = Joi.object({
  userId: Joi.string().uuid().required().messages({
    'string.guid': 'User ID must be a valid UUID',
    'any.required': 'User ID is required'
  }),
  name: Joi.string().max(255).optional().messages({
    'string.max': 'Name must not exceed 255 characters'
  }),
  role: Joi.string().min(2).max(100).required().messages({
    'string.min': 'Role must be at least 2 characters long',
    'string.max': 'Role must not exceed 100 characters',
    'any.required': 'Role is required'
  }),
  displayRole: Joi.string().max(100).optional().allow(''),
  category: Joi.string().valid('team').default('team').messages({
    'any.only': 'Category must be team'
  }),
  activity: Joi.string().max(255).optional().allow(''),
  resource: Joi.string().max(255).optional().allow(''),
  assignment: Joi.object({
    masking: Joi.string().valid('public', 'private', 'rejected').optional().messages({
      'any.only': 'Masking must be public, private, or rejected'
    })
  }).optional(),
  roleStartDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Role start date must be YYYY-MM-DD'
  }),
  roleEndDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Role end date must be YYYY-MM-DD'
  }),
  description: Joi.string().max(5000).optional().allow('', null).messages({
    'string.max': 'Description must not exceed 5000 characters'
  })
}).or('userId', 'name');

export const updateTeamMemberSchema = Joi.object({
  role: Joi.string().min(2).max(100).optional().messages({
    'string.min': 'Role must be at least 2 characters long',
    'string.max': 'Role must not exceed 100 characters'
  }),
  name: Joi.string().max(255).optional().messages({
    'string.max': 'Name must not exceed 255 characters'
  }),
  displayRole: Joi.string().max(100).optional().allow(''),
  category: Joi.string().valid('team').optional().messages({
    'any.only': 'Category must be team'
  }),
  assignment: Joi.object({
    masking: Joi.string().valid('public', 'private', 'rejected').optional().messages({
      'any.only': 'Masking must be public, private, or rejected'
    })
  }).optional(),
  roleStartDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Role start date must be YYYY-MM-DD'
  }),
  roleEndDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Role end date must be YYYY-MM-DD'
  }),
  description: Joi.string().max(5000).optional().allow('', null).messages({
    'string.max': 'Description must not exceed 5000 characters'
  })
});

export const addLegalEntityTeamMemberSchema = Joi.object({
  userId: Joi.string().uuid().optional().messages({
    'string.guid': 'User ID must be a valid UUID'
  }),
  targetUserId: Joi.string().uuid().optional().messages({
    'string.guid': 'Target user ID must be a valid UUID'
  }),
  email: Joi.string().email().optional().allow('', null).messages({
    'string.email': 'Email must be a valid email address'
  }),
  name: Joi.string().max(255).optional().allow('', null).messages({
    'string.max': 'Name must not exceed 255 characters'
  }),
  role: Joi.string().min(2).max(100).optional().messages({
    'string.min': 'Role must be at least 2 characters long',
    'string.max': 'Role must not exceed 100 characters'
  }),
  masking: Joi.string().valid('public', 'private', 'rejected').optional().messages({
    'any.only': 'Masking must be public, private, or rejected'
  }),
  roleStartDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Role start date must be YYYY-MM-DD'
  }),
  roleEndDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Role end date must be YYYY-MM-DD'
  }),
  description: Joi.string().max(5000).optional().allow('', null).messages({
    'string.max': 'Description must not exceed 5000 characters'
  })
});

export const updateLegalEntityTeamMemberSchema = Joi.object({
  role: Joi.string().min(2).max(100).optional().messages({
    'string.min': 'Role must be at least 2 characters long',
    'string.max': 'Role must not exceed 100 characters'
  }),
  masking: Joi.string().valid('public', 'private', 'rejected').optional().messages({
    'any.only': 'Masking must be public, private, or rejected'
  }),
  roleStartDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Role start date must be YYYY-MM-DD'
  }),
  roleEndDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Role end date must be YYYY-MM-DD'
  }),
  description: Joi.string().max(5000).optional().allow('', null).messages({
    'string.max': 'Description must not exceed 5000 characters'
  })
}).or('role', 'masking', 'roleStartDate', 'roleEndDate', 'description');

export const getFeedSchema = Joi.object({
  page: Joi.number().integer().min(1).optional().messages({
    'number.min': 'Page must be at least 1',
    'number.base': 'Page must be a number'
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
    'number.base': 'Limit must be a number'
  }),
  type: Joi.string().valid('project', 'activity', 'resource', 'post').optional().messages({
    'any.only': 'Type must be project, activity, resource, or post'
  })
});

export const getPopularSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
    'number.base': 'Limit must be a number'
  })
});

export const getByUserSchema = Joi.object({
  userId: Joi.string().uuid().required().messages({
    'string.guid': 'User ID must be a valid UUID',
    'any.required': 'User ID is required'
  })
});

export const getByDomainSchema = Joi.object({
  domain: Joi.string().required().messages({
    'any.required': 'Domain is required'
  })
});

export const uploadCoverSchema = Joi.object({
  file: Joi.any().required().messages({
    'any.required': 'Cover image file is required'
  })
});
export const addAlbumImageSchema = Joi.object({
  filename: Joi.string().optional().messages({
    'string.empty': 'Filename cannot be empty'
  }),
  url: Joi.string().optional()
}).or('filename', 'url').messages({
  'object.missing': 'Either filename or url is required',
  'object.unknown': '{{#label}} contains an unknown field'
});
export const updateAssignmentSchema = Joi.object({
  role: Joi.string().max(100).optional().messages({
    'string.max': 'Role must not exceed 100 characters'
  }),
  masking: Joi.string().valid('public', 'private', 'rejected').optional().messages({
    'any.only': 'Masking must be public, private, or rejected'
  }),
  status: Joi.string().valid('pending', 'accepted', 'rejected').optional().messages({
    'any.only': 'Status must be pending, accepted, or rejected'
  }),
  targetUserId: Joi.string().uuid().optional().messages({
    'string.guid': 'Target user ID must be a valid UUID'
  }),
  targetEmail: Joi.string().email().optional().messages({
    'string.email': 'Target email must be a valid email address'
  })
});

export const addLaborRowSchema = Joi.object({
  date: Joi.date().iso().required().messages({
    'date.format': 'Date must be a valid ISO date',
    'any.required': 'Date is required'
  }),
  hours: Joi.number().min(0).required().messages({
    'number.min': 'Hours must be a non-negative number',
    'any.required': 'Hours is required'
  }),
  description: Joi.string().max(5000).optional().messages({
    'string.max': 'Description must not exceed 5000 characters'
  }),
  user_id: Joi.string().uuid().optional().messages({
    'string.guid': 'User ID must be a valid UUID'
  }),
  user_name: Joi.string().max(255).optional().messages({
    'string.max': 'User name must not exceed 255 characters'
  }),
  project_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Project ID must be a valid UUID'
  }),
  activity_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Activity ID must be a valid UUID'
  })
});

export const updateLaborRowSchema = Joi.object({
  date: Joi.date().iso().optional().messages({
    'date.format': 'Date must be a valid ISO date'
  }),
  hours: Joi.number().min(0).optional().messages({
    'number.min': 'Hours must be a non-negative number'
  }),
  description: Joi.string().max(5000).optional().messages({
    'string.max': 'Description must not exceed 5000 characters'
  }),
  user_name: Joi.string().max(255).optional().messages({
    'string.max': 'User name must not exceed 255 characters'
  })
});

export const searchUsersSchema = Joi.object({
  q: Joi.string().min(2).required().messages({
    'string.min': 'Search query must be at least 2 characters long',
    'any.required': 'Search query is required'
  })
});

export const updateDisplayNameSchema = Joi.object({
  displayName: Joi.string().max(255).optional().messages({
    'string.max': 'Display name must not exceed 255 characters'
  })
});

export const updateAssignmentMaskingSchema = Joi.object({
  assignmentId: Joi.string().uuid().required().messages({
    'string.guid': 'Assignment ID must be a valid UUID',
    'any.required': 'Assignment ID is required'
  }),
  masking: Joi.string().valid('public', 'private', 'rejected').required().messages({
    'any.only': 'Masking must be public, private, or rejected',
    'any.required': 'Masking is required'
  })
});

export const createResourceListingSchema = Joi.object({
  price: Joi.number().positive().required().messages({
    'number.positive': 'Price must be a positive number',
    'any.required': 'Price is required'
  }),
  currency: Joi.string().length(3).default('USD').optional().messages({
    'string.length': 'Currency must be a 3-letter code (e.g., USD)'
  }),
  notes: Joi.string().max(1000).optional().allow('').messages({
    'string.max': 'Listing notes must not exceed 1000 characters'
  })
});

export const updateResourceListingSchema = Joi.object({
  // Zero is a valid free listing; the resource detail UI sends 0 when no
  // price has been entered.
  price: Joi.number().min(0).optional().messages({
    'number.min': 'Price cannot be negative'
  }),
  currency: Joi.string().length(3).optional().messages({
    'string.length': 'Currency must be a 3-letter code (e.g., USD)'
  }),
  listing_status: Joi.string().valid('not_for_sale', 'for_sale').optional().messages({
    'any.only': 'Listing status must be not_for_sale or for_sale'
  }),
  notes: Joi.string().max(1000).optional().allow('').messages({
    'string.max': 'Listing notes must not exceed 1000 characters'
  }),
  metadata: Joi.object().optional().messages({
    'object.base': 'Metadata must be an object'
  }),
  offered_count: Joi.number().integer().min(0).optional().messages({
    'number.integer': 'Offered count must be an integer',
    'number.min': 'Offered count cannot be negative'
  }),
  sold_count: Joi.number().integer().min(0).optional().messages({
    'number.integer': 'Sold count must be an integer',
    'number.min': 'Sold count cannot be negative'
  }),
  reserved_count: Joi.number().integer().min(0).optional().messages({
    'number.integer': 'Reserved count must be an integer',
    'number.min': 'Reserved count cannot be negative'
  }),
  available_count: Joi.number().integer().min(0).optional().messages({
    'number.integer': 'Available count must be an integer',
    'number.min': 'Available count cannot be negative'
  }),
  sell_available_item_index: Joi.number().integer().min(0).optional().messages({
    'number.integer': 'Item index must be an integer',
    'number.min': 'Item index cannot be negative'
  }),
  reserve_available_item_index: Joi.number().integer().min(0).optional().messages({
    'number.integer': 'Item index must be an integer',
    'number.min': 'Item index cannot be negative'
  }),
  quantity: Joi.number().integer().min(1).optional().messages({
    'number.integer': 'Amount must be a whole number',
    'number.min': 'Amount must be at least 1'
  }),
  sale_amount: Joi.number().min(0).optional().messages({
    'number.base': 'Amount must be a number',
    'number.min': 'Amount cannot be negative'
  }),
  buyer_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Buyer ID must be a valid UUID'
  })
});

export const createResourceTransactionSchema = Joi.object({
  resource_id: Joi.string().uuid().required().messages({
    'string.guid': 'Resource ID must be a valid UUID',
    'any.required': 'Resource ID is required'
  }),
  buyer_id: Joi.string().uuid().required().messages({
    'string.guid': 'Buyer ID must be a valid UUID',
    'any.required': 'Buyer ID is required'
  }),
  price: Joi.number().positive().required().messages({
    'number.positive': 'Price must be a positive number',
    'any.required': 'Price is required'
  }),
  currency: Joi.string().length(3).default('USD').optional().messages({
    'string.length': 'Currency must be a 3-letter code (e.g., USD)'
  }),
  notes: Joi.string().max(1000).optional().allow('').messages({
    'string.max': 'Transaction notes must not exceed 1000 characters'
  })
});

export const updateResourceTransactionSchema = Joi.object({
  action: Joi.string().valid('delete', 'update_buyer_masking', 'update_group_cell').optional(),
  buyer_masking: Joi.string().valid('public', 'private', 'rejected').when('action', {
    is: 'update_buyer_masking', then: Joi.required(), otherwise: Joi.optional()
  }),
  quantity: Joi.number().integer().min(1).optional().messages({
    'number.integer': 'Amount must be a whole number',
    'number.min': 'Amount must be at least 1'
  }),
  sold_quantity: Joi.number().integer().min(0).optional(),
  reserved_quantity: Joi.number().integer().min(0).optional(),
  status: Joi.string().valid('pending', 'accepted', 'rejected', 'completed', 'cancelled', 'reserved').when('action', {
    is: Joi.valid('delete', 'update_buyer_masking', 'update_group_cell'), then: Joi.optional(), otherwise: Joi.required()
  }).messages({
    'any.only': 'Status must be pending, accepted, rejected, completed, cancelled, or reserved',
    'any.required': 'Status is required'
  }),
  price: Joi.number().min(0).optional().allow(null).messages({
    'number.min': 'Price cannot be negative'
  }),
  currency: Joi.string().length(3).optional().messages({
    'string.length': 'Currency must be a 3-letter code (e.g., USD)'
  }),
  notes: Joi.string().max(1000).optional().allow('').messages({
    'string.max': 'Transaction notes must not exceed 1000 characters'
  })
});

export const sellAvailableResourceItemSchema = Joi.object({
  item_index: Joi.number().integer().min(0).required().messages({
    'number.integer': 'Item index must be an integer',
    'number.min': 'Item index cannot be negative',
    'any.required': 'Item index is required'
  }),
  buyer_id: Joi.string().uuid().required().messages({
    'string.guid': 'Buyer ID must be a valid UUID',
    'any.required': 'Buyer ID is required'
  })
});

export const getResourceTransactionsSchema = Joi.object({
  page: Joi.number().integer().min(1).optional().messages({
    'number.min': 'Page must be at least 1',
    'number.base': 'Page must be a number'
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
    'number.base': 'Limit must be a number'
  }),
  status: Joi.string().valid('pending', 'accepted', 'rejected', 'completed', 'cancelled', 'reserved').optional().messages({
    'any.only': 'Status must be pending, accepted, rejected, completed, cancelled, or reserved'
  })
});

export const activityIdParamSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'Activity ID must be a valid UUID',
    'any.required': 'Activity ID is required'
  })
});

export const projectIdParamSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'Project ID must be a valid UUID',
    'any.required': 'Project ID is required'
  })
});

export const activityIdWithDocIdSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'Activity ID must be a valid UUID',
    'any.required': 'Activity ID is required'
  }),
  docId: Joi.string().uuid().required().messages({
    'string.guid': 'Document ID must be a valid UUID',
    'any.required': 'Document ID is required'
  })
});

export const activityIdWithTaskIdSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'Activity ID must be a valid UUID',
    'any.required': 'Activity ID is required'
  }),
  tid: Joi.string().uuid().required().messages({
    'string.guid': 'Task ID must be a valid UUID',
    'any.required': 'Task ID is required'
  })
});

export const activityIdWithMilestoneIdSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'Activity ID must be a valid UUID',
    'any.required': 'Activity ID is required'
  }),
  mid: Joi.string().uuid().required().messages({
    'string.guid': 'Milestone ID must be a valid UUID',
    'any.required': 'Milestone ID is required'
  })
});

export const activityIdWithAssigneeIdSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'Activity ID must be a valid UUID',
    'any.required': 'Activity ID is required'
  }),
  assigneeId: Joi.string().uuid().required().messages({
    'string.guid': 'Assignee ID must be a valid UUID',
    'any.required': 'Assignee ID is required'
  })
});
