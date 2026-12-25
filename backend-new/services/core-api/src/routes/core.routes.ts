import { Router, Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import crypto from 'crypto';
import projectController from '../controllers/project.controller';
import activityController from '../controllers/activity.controller';
import resourceController from '../controllers/resource.controller';
import interactionController from '../controllers/interaction.controller';
import { PostController } from '../controllers/interaction.controller';
import { InteractionService } from '../services/interaction.service';
import userController from '../controllers/user.controller';
import aiAssistantController from '../controllers/ai-assistant.controller';
import adsController from '../controllers/ads.controller';
import messagingController from '../controllers/messaging.controller';
import geocodingController from '../controllers/geocoding.controller';
import taskConversationController from '../controllers/task-conversation.controller';
import { getDatabase } from '@shared/database/connection';
const postController = new PostController(new InteractionService(getDatabase()));
import settingsController from '../controllers/settings.controller';
import homeController from '../controllers/home.controller';
import documentController from '../controllers/document.controller';
import laborController from '../controllers/labor.controller';
import planController from '../controllers/plan.controller';
import authMiddleware from '../middleware/auth.middleware';
import { validate, validateParams } from '@shared/middleware/validation.middleware';
import {
  createProjectSchema,
  updateProjectSchema,
  createActivitySchema,
  updateActivitySchema,
  createResourceSchema,
  updateResourceSchema,
  updateVisibilitySchema,
  addTeamMemberSchema,
  updateTeamMemberSchema,
  addLegalEntityTeamMemberSchema,
  updateLegalEntityTeamMemberSchema,
  addAlbumImageSchema,
  createResourceListingSchema,
  updateResourceListingSchema,
  sellAvailableResourceItemSchema,
  createResourceTransactionSchema,
  updateResourceTransactionSchema,
  getResourceTransactionsSchema,
  activityIdParamSchema,
  activityIdWithDocIdSchema,
  activityIdWithTaskIdSchema,
  activityIdWithMilestoneIdSchema,
  activityIdWithAssigneeIdSchema,
  projectIdParamSchema
} from '../validators/core.validator';

const uploadsRoot = path.resolve(process.cwd(), '../../uploads');

const ensureDir = (dir: string) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

ensureDir(uploadsRoot);
ensureDir(path.resolve(uploadsRoot, 'logos'));
ensureDir(path.resolve(uploadsRoot, 'ads'));
ensureDir(path.resolve(uploadsRoot, 'slideshows'));
ensureDir(path.resolve(uploadsRoot, 'posts/temp'));
ensureDir(path.resolve(uploadsRoot, 'documents'));

const createUserDocumentsMulter = () => {
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        try {
          const userId = req.params.id;
          const dest = path.resolve(uploadsRoot, 'users', userId || '', 'documents');
          ensureDir(dest);
          cb(null, dest);
        } catch (err) {
          cb(err as Error, '');
        }
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname);
        const randomName = crypto.randomBytes(16).toString('hex');
        cb(null, `doc-${randomName}${ext}`);
      }
    })
  });
};

const createDocMulter = (subdir: string, paramName = 'id') => {
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        try {
          const entityId = req.params[paramName];
          const dest = path.resolve(uploadsRoot, subdir, entityId || '', 'documents');
          ensureDir(dest);
          cb(null, dest);
        } catch (err) {
          cb(err as Error, '');
        }
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname);
        const randomName = crypto.randomBytes(16).toString('hex');
        cb(null, `doc-${randomName}${ext}`);
      }
    })
  });
};

const createMediaMulter = (subdir: string, paramName = 'id') => {
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        try {
          const entityId = req.params[paramName];
          const dest = path.resolve(uploadsRoot, subdir, entityId || '');
          ensureDir(dest);
          cb(null, dest);
        } catch (err) {
          cb(err as Error, '');
        }
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname);
        const randomName = crypto.randomBytes(16).toString('hex');
        cb(null, `media-${randomName}${ext}`);
      }
    })
  });
};

const createCoverMulter = (subdir: string, paramName = 'id') => {
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        try {
          const entityId = req.params[paramName];
          const dest = path.resolve(uploadsRoot, subdir, entityId || '');
          ensureDir(dest);
          cb(null, dest);
        } catch (err) {
          cb(err as Error, '');
        }
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname);
        const randomName = crypto.randomBytes(16).toString('hex');
        cb(null, `cover-${randomName}${ext}`);
      }
    })
  });
};

const createAvatarMulter = (subdir: string, paramName = 'id') => {
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        try {
          const entityId = req.params[paramName];
          const dest = path.resolve(uploadsRoot, subdir, entityId || '');
          ensureDir(dest);
          cb(null, dest);
        } catch (err) {
          cb(err as Error, '');
        }
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname);
        const randomName = crypto.randomBytes(16).toString('hex');
        cb(null, `avatar-${randomName}${ext}`);
      }
    })
  });
};

const adsMulter = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.resolve(uploadsRoot, 'ads')),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const randomName = crypto.randomBytes(16).toString('hex');
      cb(null, `${randomName}${ext}`);
    }
  })
});
const slideshowMulter = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.resolve(uploadsRoot, 'slideshows')),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const randomName = crypto.randomBytes(16).toString('hex');
      cb(null, `${randomName}${ext}`);
    }
  })
});
const postsTempMulter = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.resolve(uploadsRoot, 'posts/temp')),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const randomName = crypto.randomBytes(16).toString('hex');
      cb(null, `${randomName}${ext}`);
    }
  })
});
const logoMulter = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.resolve(uploadsRoot, 'logos')),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const randomName = crypto.randomBytes(16).toString('hex');
      cb(null, `${randomName}${ext}`);
    }
  })
});
const documentsMulter = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.resolve(uploadsRoot, 'documents')),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const randomName = crypto.randomBytes(16).toString('hex');
      cb(null, `${randomName}${ext}`);
    }
  })
});
const projectsCoverMulter = createCoverMulter('projects');
const activitiesCoverMulter = createCoverMulter('activities');
const resourcesCoverMulter = createCoverMulter('resources');
const projectsDocMulter = createDocMulter('projects');
const activitiesDocMulter = createDocMulter('activities');
const resourcesDocMulter = createDocMulter('resources');
const usersAvatarMulter = createAvatarMulter('users');
const usersCoverMulter = createCoverMulter('users');
const usersDocMulter = createUserDocumentsMulter();
const projectsMediaMulter = createMediaMulter('projects');
const activitiesMediaMulter = createMediaMulter('activities');
const resourcesMediaMulter = createMediaMulter('resources');

const applyProjectsDocMulter = (req: Request, res: Response, next: NextFunction) => {
  if (req.is('multipart/form-data') || req.is('application/octet-stream')) {
    return projectsDocMulter.single('file')(req, res, next);
  }
  next();
};

const applyActivitiesDocMulter = (req: Request, res: Response, next: NextFunction) => {
  if (req.is('multipart/form-data') || req.is('application/octet-stream')) {
    return activitiesDocMulter.single('file')(req, res, next);
  }
  next();
};

const applyResourcesDocMulter = (req: Request, res: Response, next: NextFunction) => {
  if (req.is('multipart/form-data') || req.is('application/octet-stream')) {
    return resourcesDocMulter.single('file')(req, res, next);
  }
  next();
};

const resolveUserId = (req: Request, res: Response, next: NextFunction) => {
  if (req.params.id === 'me') {
    req.params.id = req.user?.userId as string;
  }
  next();
};

const router = Router();

// Legacy path aliases for backward compatibility (without /api/v1 prefix)
router.get('/projects', projectController.getAll.bind(projectController));
router.get('/projects/accessible', authMiddleware.authenticate(), projectController.getAccessible.bind(projectController));
router.post('/projects', authMiddleware.authenticate(), validate(createProjectSchema), projectController.create.bind(projectController));
router.get('/activitys', authMiddleware.optionalAuth(), activityController.getAll.bind(activityController));
router.post('/activitys', authMiddleware.authenticate(), validate(createActivitySchema), activityController.create.bind(activityController));
router.get('/activities', authMiddleware.optionalAuth(), activityController.getAll.bind(activityController));
router.post('/activities', authMiddleware.authenticate(), validate(createActivitySchema), activityController.create.bind(activityController));
router.get('/resources', resourceController.getAll.bind(resourceController));
router.post('/resources', authMiddleware.authenticate(), validate(createResourceSchema), resourceController.create.bind(resourceController));
router.get('/posts', authMiddleware.optionalAuth(), postController.getAll.bind(postController));
router.post('/posts', authMiddleware.authenticate(), postController.create.bind(postController));

// Core API v1 activities
router.get('/api/v1/activities', authMiddleware.optionalAuth(), activityController.getAll.bind(activityController));
router.post('/api/v1/activities', authMiddleware.authenticate(), validate(createActivitySchema), activityController.create.bind(activityController));

// Home
router.get('/home', authMiddleware.optionalAuth(), homeController.getHome.bind(homeController));
router.get('/home/storage', authMiddleware.authenticate(), homeController.getUserStorage.bind(homeController));
router.get('/admin/stats', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), homeController.getAdminStats.bind(homeController));

// Public routes (legacy)
router.get('/public/projects', projectController.getAll.bind(projectController));
router.get('/public/activities', activityController.getAll.bind(activityController));
router.get('/public/resources', resourceController.getAll.bind(resourceController));

// Projects routes
router.get('/projects/:id', authMiddleware.optionalAuth(), projectController.getById.bind(projectController));
router.put('/projects/:id', authMiddleware.authenticate(), validate(updateProjectSchema), projectController.update.bind(projectController));
router.delete('/projects/:id', authMiddleware.authenticate(), validateParams(projectIdParamSchema), projectController.delete.bind(projectController));
router.patch('/projects/:id/visibility', authMiddleware.authenticate(), validate(updateVisibilitySchema), projectController.updateVisibility.bind(projectController));
router.post('/projects/:id/documents', authMiddleware.authenticate(), applyProjectsDocMulter, projectController.addDocument.bind(projectController));
router.delete('/projects/:id/documents/:docId', authMiddleware.authenticate(), projectController.removeDocument.bind(projectController));
router.post('/projects/:id/schedule', authMiddleware.authenticate(), projectController.updateSchedule.bind(projectController));
router.post('/projects/:id/schedule/milestones', authMiddleware.authenticate(), projectController.addMilestone.bind(projectController));
router.put('/projects/:id/schedule/milestones/:mid', authMiddleware.authenticate(), projectController.updateMilestone.bind(projectController));
router.delete('/projects/:id/schedule/milestones/:mid', authMiddleware.authenticate(), projectController.deleteMilestone.bind(projectController));
router.post('/projects/:id/schedule/tasks', authMiddleware.authenticate(), projectController.addTask.bind(projectController));
router.put('/projects/:id/schedule/tasks/:tid', authMiddleware.authenticate(), projectController.updateTask.bind(projectController));
router.delete('/projects/:id/schedule/tasks/:tid', authMiddleware.authenticate(), projectController.deleteTask.bind(projectController));
router.get('/projects/:id/schedule/tasks/:tid/conversation', authMiddleware.authenticate(), taskConversationController.getOrCreate.bind(taskConversationController));
router.post('/projects/:id/schedule/tasks/:tid/conversation', authMiddleware.authenticate(), taskConversationController.getOrCreate.bind(taskConversationController));
router.patch('/projects/:id/acl', authMiddleware.authenticate(), projectController.updateACL.bind(projectController));
router.patch('/projects/:id/assignment', authMiddleware.authenticate(), projectController.updateAssignment.bind(projectController));
router.put('/projects/:id/assignment/status', authMiddleware.authenticate(), projectController.updateAssignmentStatus.bind(projectController));
router.delete('/projects/:id/team/:memberId', authMiddleware.authenticate(), projectController.deleteTeamMember.bind(projectController));
router.post('/projects/:id/team', authMiddleware.authenticate(), validate(addTeamMemberSchema), projectController.addTeamMember.bind(projectController));
router.post('/projects/:id/album', authMiddleware.authenticate(), validate(addAlbumImageSchema), projectController.addAlbumImage.bind(projectController));
router.post('/projects/:id/media', authMiddleware.authenticate(), projectsMediaMulter.single('file'), projectController.uploadMedia.bind(projectController));

// Projects interactions
router.post('/projects/:id/like', authMiddleware.authenticate(), interactionController.likeProject.bind(interactionController));
router.delete('/projects/:id/like', authMiddleware.authenticate(), interactionController.unlikeProject.bind(interactionController));
router.post('/projects/:id/comment', authMiddleware.authenticate(), interactionController.commentProject.bind(interactionController));
router.get('/projects/:id/comments', interactionController.getProjectComments.bind(interactionController));
router.post('/projects/:id/share', authMiddleware.authenticate(), interactionController.shareProject.bind(interactionController));
router.post('/projects/:id/share/internal', authMiddleware.authenticate(), interactionController.shareProjectInternal.bind(interactionController));
router.post('/projects/:id/views', authMiddleware.optionalAuth(), projectController.incrementViews.bind(projectController));
router.get('/projects/:id/feed', authMiddleware.optionalAuth(), projectController.getFeed.bind(projectController));
router.get('/projects/:id/popular', projectController.getPopular.bind(projectController));
router.get('/projects/:id/users/:userId', projectController.getByUser.bind(projectController));
router.get('/projects/:id/domain/:domain', projectController.getByDomain.bind(projectController));
router.patch('/projects/:id/team/:memberId', authMiddleware.authenticate(), validate(updateTeamMemberSchema), projectController.updateTeamMember.bind(projectController));
router.patch('/projects/:id/team/:memberId/masking', authMiddleware.authenticate(), projectController.updateTeamMemberMasking.bind(projectController));
router.get('/projects/:id/documents', projectController.getDocuments.bind(projectController));
router.delete('/projects/:id/album/:imageUrl', authMiddleware.authenticate(), projectController.removeAlbumImage.bind(projectController));
router.patch('/projects/:id/album/:imageUrl/cover', authMiddleware.authenticate(), projectController.promoteToCover.bind(projectController));
router.post('/projects/:id/cover', authMiddleware.authenticate(), projectsCoverMulter.single('file'), projectController.uploadCover.bind(projectController));
router.delete('/projects/:id/cover', authMiddleware.authenticate(), projectController.removeCoverImage.bind(projectController));
router.get('/projects/:id/acl', projectController.getACL.bind(projectController));
router.get('/projects/:id/assignments', projectController.getAssignments.bind(projectController));
router.put('/projects/:id/labor/:lid', authMiddleware.authenticate(), projectController.updateLaborRow.bind(projectController));
router.delete('/projects/:id/labor/:lid', authMiddleware.authenticate(), projectController.deleteLaborRow.bind(projectController));

// Projects additional routes
router.post('/projects/:id/invite', authMiddleware.authenticate(), projectController.inviteMember.bind(projectController));
router.post('/projects/:id/accept-invite/:inviteToken', projectController.acceptInvite.bind(projectController));
router.get('/projects/:id/settings', authMiddleware.authenticate(), projectController.getSettings.bind(projectController));
router.put('/projects/:id/settings', authMiddleware.authenticate(), projectController.updateSettings.bind(projectController));
router.get('/projects/:id/stats', projectController.getStats.bind(projectController));
router.get('/projects/:id/search', projectController.searchProjects.bind(projectController));
router.post('/projects/:id/duplicate', authMiddleware.authenticate(), projectController.duplicateProject.bind(projectController));
router.post('/projects/:id/archive', authMiddleware.authenticate(), projectController.archiveProject.bind(projectController));
router.post('/projects/:id/unarchive', authMiddleware.authenticate(), projectController.unarchiveProject.bind(projectController));
router.patch('/projects/:id/status', authMiddleware.authenticate(), projectController.updateStatus.bind(projectController));
router.post('/projects/:id/leave', authMiddleware.authenticate(), projectController.leaveProject.bind(projectController));
router.post('/projects/:id/transfer-ownership', authMiddleware.authenticate(), projectController.transferOwnership.bind(projectController));

// Activities routes
router.get('/activities/:id', authMiddleware.optionalAuth(), validateParams(activityIdParamSchema), activityController.getById.bind(activityController));
router.put('/activities/:id', authMiddleware.authenticate(), validateParams(activityIdParamSchema), validate(updateActivitySchema), activityController.update.bind(activityController));
router.delete('/activities/:id', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.delete.bind(activityController));
router.patch('/activities/:id/visibility', authMiddleware.authenticate(), validateParams(activityIdParamSchema), validate(updateVisibilitySchema), activityController.updateVisibility.bind(activityController));
router.patch('/activities/:id/status', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.updateStatus.bind(activityController));
router.delete('/activities/:id/documents/:docId', authMiddleware.authenticate(), validateParams(activityIdWithDocIdSchema), activityController.removeDocument.bind(activityController));
router.post('/activities/:id/schedule', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.updateSchedule.bind(activityController));
router.put('/activities/:id/schedule', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.updateSchedule.bind(activityController));
router.post('/activities/:id/schedule/milestones', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.addMilestone.bind(activityController));
router.put('/activities/:id/schedule/milestones/:mid', authMiddleware.authenticate(), validateParams(activityIdWithMilestoneIdSchema), activityController.updateMilestone.bind(activityController));
router.delete('/activities/:id/schedule/milestones/:mid', authMiddleware.authenticate(), validateParams(activityIdWithMilestoneIdSchema), activityController.deleteMilestone.bind(activityController));
router.post('/activities/:id/schedule/tasks', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.addTask.bind(activityController));
router.put('/activities/:id/schedule/tasks/:tid', authMiddleware.authenticate(), validateParams(activityIdWithTaskIdSchema), activityController.updateTask.bind(activityController));
router.delete('/activities/:id/schedule/tasks/:tid', authMiddleware.authenticate(), validateParams(activityIdWithTaskIdSchema), activityController.deleteTask.bind(activityController));
router.get('/activities/:id/schedule/tasks/:tid/conversation', authMiddleware.authenticate(), validateParams(activityIdWithTaskIdSchema), taskConversationController.getOrCreate.bind(taskConversationController));
router.post('/activities/:id/schedule/tasks/:tid/conversation', authMiddleware.authenticate(), validateParams(activityIdWithTaskIdSchema), taskConversationController.getOrCreate.bind(taskConversationController));
router.patch('/activities/:id/acl', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.updateACL.bind(activityController));
router.patch('/activities/:id/assignment', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.updateAssignment.bind(activityController));
router.post('/activities/:id/assignments', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.addAssignment.bind(activityController));
router.patch('/activities/:id/assignments/masking', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.updateAssignmentMasking.bind(activityController));
router.put('/activities/:id/assignment/status', authMiddleware.authenticate(), validateParams(activityIdParamSchema), activityController.updateAssignmentStatus.bind(activityController));
router.delete('/activities/:id/assignees/:assigneeId', authMiddleware.authenticate(), validateParams(activityIdWithAssigneeIdSchema), activityController.removeAssignment.bind(activityController));
router.put('/activities/:id/assignees/:assigneeId', authMiddleware.authenticate(), validateParams(activityIdWithAssigneeIdSchema), activityController.updateAssignee.bind(activityController));
router.get('/projects/:projectId/activities', activityController.getByProjectId.bind(activityController));

// Activities interactions
router.post('/activities/:id/like', authMiddleware.authenticate(), interactionController.likeActivity.bind(interactionController));
router.delete('/activities/:id/like', authMiddleware.authenticate(), interactionController.unlikeActivity.bind(interactionController));
router.post('/activities/:id/comment', authMiddleware.authenticate(), interactionController.commentActivity.bind(interactionController));
router.post('/activities/:id/share', authMiddleware.authenticate(), interactionController.shareActivity.bind(interactionController));
router.post('/activities/:id/share/internal', authMiddleware.authenticate(), interactionController.shareActivity.bind(interactionController));
router.post('/activities/:id/views', authMiddleware.optionalAuth(), activityController.incrementViews.bind(activityController));
router.get('/activities/:id/feed', authMiddleware.optionalAuth(), activityController.getFeed.bind(activityController));
router.get('/activities/:id/popular', activityController.getPopular.bind(activityController));
router.get('/activities/:id/users/:userId', activityController.getByUser.bind(activityController));
router.get('/activities/:id/domain/:domain', activityController.getByDomain.bind(activityController));
router.get('/activities/:id/documents', activityController.getDocuments.bind(activityController));
router.post('/activities/:id/album', authMiddleware.authenticate(), validate(addAlbumImageSchema), activityController.addAlbumImage.bind(activityController));
router.post('/activities/:id/media', authMiddleware.authenticate(), activitiesMediaMulter.single('file'), activityController.uploadMedia.bind(activityController));
router.delete('/activities/:id/album/:imageUrl', authMiddleware.authenticate(), activityController.removeAlbumImage.bind(activityController));
router.patch('/activities/:id/album/:imageUrl/cover', authMiddleware.authenticate(), activityController.promoteToCover.bind(activityController));
router.post('/activities/:id/cover', authMiddleware.authenticate(), activitiesCoverMulter.single('file'), activityController.uploadCover.bind(activityController));
router.delete('/activities/:id/cover', authMiddleware.authenticate(), activityController.removeCoverImage.bind(activityController));
router.get('/activities/:id/acl', activityController.getACL.bind(activityController));
router.get('/activities/:id/assignments', activityController.getAssignments.bind(activityController));
router.get('/activities/:id/comments', interactionController.getActivityComments.bind(interactionController));
router.put('/activities/:id/labor/:lid', authMiddleware.authenticate(), activityController.updateLaborRow.bind(activityController));
router.delete('/activities/:id/labor/:lid', authMiddleware.authenticate(), activityController.deleteLaborRow.bind(activityController));

// Activities additional routes
router.get('/activities/:id/assignees', activityController.getAssignees.bind(activityController));
router.get('/activities/:id/attachments', activityController.getAttachments.bind(activityController));
router.post('/activities/:id/attachments', authMiddleware.authenticate(), activityController.addAttachment.bind(activityController));
router.delete('/activities/:id/attachments/:attachmentId', authMiddleware.authenticate(), activityController.removeAttachment.bind(activityController));
router.get('/activities/stats', activityController.getStats.bind(activityController));
router.get('/activities/search', activityController.searchActivities.bind(activityController));
router.post('/activities/:id/duplicate', authMiddleware.authenticate(), activityController.duplicateActivity.bind(activityController));
router.post('/activities/:id/time-log', authMiddleware.authenticate(), activityController.logTime.bind(activityController));
router.get('/activities/:id/time-logs', activityController.getTimeLogs.bind(activityController));
router.post('/activities/:id/transfer-coordinator', authMiddleware.authenticate(), activityController.transferCoordinator.bind(activityController));

// Resources routes
router.get('/resources/test', (_req, res) => {
  res.json({ message: 'Core API is working!', timestamp: new Date().toISOString() });
});
router.post('/resources/create-temp', authMiddleware.authenticate(), validate(createResourceSchema), resourceController.create.bind(resourceController));
router.get('/resources/:id', authMiddleware.optionalAuth(), resourceController.getById.bind(resourceController));
router.put('/resources/:id', authMiddleware.authenticate(), validate(updateResourceSchema), resourceController.update.bind(resourceController));
router.delete('/resources/:id', authMiddleware.authenticate(), resourceController.delete.bind(resourceController));
router.patch('/resources/:id/visibility', authMiddleware.authenticate(), validate(updateVisibilitySchema), resourceController.updateVisibility.bind(resourceController));
router.post('/resources/:id/documents', authMiddleware.authenticate(), applyResourcesDocMulter, resourceController.addDocument.bind(resourceController));
router.delete('/resources/:id/documents/:docId', authMiddleware.authenticate(), resourceController.removeDocument.bind(resourceController));

// Documents routes
router.get('/documents', documentController.getAll.bind(documentController));
router.get('/documents/:id', documentController.getById.bind(documentController));
router.post('/documents', authMiddleware.authenticate(), documentController.create.bind(documentController));
router.put('/documents/:id', authMiddleware.authenticate(), documentController.update.bind(documentController));
router.delete('/documents/:id', authMiddleware.authenticate(), documentController.delete.bind(documentController));
router.post('/documents/:id/viewers', authMiddleware.authenticate(), documentController.addViewer.bind(documentController));
router.delete('/documents/:id/viewers/:userId', authMiddleware.authenticate(), documentController.removeViewer.bind(documentController));
router.post('/projects/:id/documents', authMiddleware.authenticate(), documentController.createForProject.bind(documentController));
router.get('/projects/:id/documents', documentController.getForProject.bind(documentController));
router.post('/activities/:id/documents', authMiddleware.authenticate(), applyActivitiesDocMulter, documentController.createForActivity.bind(documentController));
router.get('/activities/:id/documents', documentController.getForActivity.bind(documentController));
router.get('/resources/:id/documents', documentController.getForResource.bind(documentController));
router.post('/resources/:id/album', authMiddleware.authenticate(), validate(addAlbumImageSchema), resourceController.addAlbumImage.bind(resourceController));
router.delete('/resources/:id/album/:imageUrl', authMiddleware.authenticate(), resourceController.removeAlbumImage.bind(resourceController));
router.post('/resources/:id/images/:filename', authMiddleware.authenticate(), resourceController.addImage.bind(resourceController));
router.delete('/resources/:id/images/:filename', authMiddleware.authenticate(), resourceController.removeImage.bind(resourceController));
router.post('/resources/:id/images/upload', authMiddleware.authenticate(), resourceController.uploadImages.bind(resourceController));
router.post('/resources/:id/media', authMiddleware.authenticate(), resourcesMediaMulter.single('file'), resourceController.uploadMedia.bind(resourceController));
router.post('/resources/:id/cover', authMiddleware.authenticate(), resourcesCoverMulter.single('file'), resourceController.updateCoverImage.bind(resourceController));
router.delete('/resources/:id/cover', authMiddleware.authenticate(), resourceController.removeCoverImage.bind(resourceController));
router.post('/resources/:id/users', authMiddleware.authenticate(), resourceController.addUser.bind(resourceController));
router.delete('/resources/:id/users/:userId', authMiddleware.authenticate(), resourceController.removeUser.bind(resourceController));
router.patch('/resources/:id/acl', authMiddleware.authenticate(), resourceController.updateACL.bind(resourceController));
router.patch('/resources/:id/status', authMiddleware.authenticate(), resourceController.updateStatus.bind(resourceController));
router.patch('/resources/:id/assignment', authMiddleware.authenticate(), resourceController.updateAssignment.bind(resourceController));
router.patch('/resources/:id/assignments/masking', authMiddleware.authenticate(), resourceController.updateAssignmentMasking.bind(resourceController));
router.put('/resources/:id/assignment/status', authMiddleware.authenticate(), resourceController.updateAssignmentStatus.bind(resourceController));
router.patch('/resources/:id/team/:memberId', authMiddleware.authenticate(), resourceController.updateTeamMember.bind(resourceController));
router.patch('/resources/:id/team/:memberId/masking', authMiddleware.authenticate(), resourceController.updateTeamMemberMasking.bind(resourceController));
router.get('/projects/:projectId/resources', resourceController.getByProjectId.bind(resourceController));
router.get('/activities/:activityId/resources', resourceController.getByActivityId.bind(resourceController));

// Resources interactions
router.post('/resources/:id/like', authMiddleware.authenticate(), interactionController.likeResource.bind(interactionController));
router.delete('/resources/:id/like', authMiddleware.authenticate(), interactionController.unlikeResource.bind(interactionController));
router.post('/resources/:id/comment', authMiddleware.authenticate(), interactionController.commentResource.bind(interactionController));
router.post('/resources/:id/share', authMiddleware.authenticate(), interactionController.shareResource.bind(interactionController));
router.post('/resources/:id/share/internal', authMiddleware.authenticate(), interactionController.shareResource.bind(interactionController));
router.get('/resources/:id/feed', authMiddleware.optionalAuth(), resourceController.getFeed.bind(resourceController));
router.get('/resources/:id/popular', resourceController.getPopular.bind(resourceController));
router.get('/resources/:id/users/:userId', resourceController.getByUser.bind(resourceController));
router.get('/resources/:id/domain/:domain', resourceController.getByDomain.bind(resourceController));
router.get('/resources/:id/documents', resourceController.getDocuments.bind(resourceController));
router.get('/resources/:id/acl', resourceController.getACL.bind(resourceController));
router.get('/resources/:id/assignments', resourceController.getAssignments.bind(resourceController));
router.post('/resources/:id/labor', authMiddleware.authenticate(), resourceController.addLaborRow.bind(resourceController));
router.get('/resources/:id/labor', resourceController.getLaborRows.bind(resourceController));
router.put('/resources/:id/labor/:lid', authMiddleware.authenticate(), resourceController.updateLaborRow.bind(resourceController));
router.delete('/resources/:id/labor/:lid', authMiddleware.authenticate(), resourceController.deleteLaborRow.bind(resourceController));

// Resources additional routes
router.get('/resources/:id/download', authMiddleware.authenticate(), resourceController.downloadResource.bind(resourceController));
router.post('/resources/:id/view', authMiddleware.optionalAuth(), resourceController.trackView.bind(resourceController));
router.delete('/resources/:id/share/:userId', authMiddleware.authenticate(), resourceController.unshareResource.bind(resourceController));
router.get('/resources/:id/shared', authMiddleware.authenticate(), resourceController.getSharedResources.bind(resourceController));
router.get('/resources/:id/stats', resourceController.getStats.bind(resourceController));
router.get('/resources/:id/search', resourceController.searchResources.bind(resourceController));
router.post('/resources/:id/duplicate', authMiddleware.authenticate(), resourceController.duplicateResource.bind(resourceController));
router.get('/resources/:id/versions', authMiddleware.authenticate(), resourceController.getVersions.bind(resourceController));
router.post('/resources/:id/versions/:version/restore', authMiddleware.authenticate(), resourceController.restoreVersion.bind(resourceController));
router.get('/resources/:id/permissions', authMiddleware.authenticate(), resourceController.getPermissions.bind(resourceController));
router.get('/resources/:id/teams', authMiddleware.authenticate(), resourceController.getTeams.bind(resourceController));
router.get('/resources/:id/images', resourceController.getImages.bind(resourceController));
router.post('/resources/:id/transfer-provider', authMiddleware.authenticate(), resourceController.transferProvider.bind(resourceController));

// Resource marketplace routes
router.post('/resources/:id/list', authMiddleware.authenticate(), validate(createResourceListingSchema), resourceController.listResource.bind(resourceController));
router.patch('/resources/:id/listing', authMiddleware.authenticate(), validate(updateResourceListingSchema), resourceController.updateListing.bind(resourceController));
router.post('/resources/:id/available-items/sell', authMiddleware.authenticate(), validate(sellAvailableResourceItemSchema), resourceController.updateListing.bind(resourceController));
router.delete('/resources/:id/listing', authMiddleware.authenticate(), resourceController.unlistResource.bind(resourceController));
router.post('/resources/transactions', authMiddleware.authenticate(), validate(createResourceTransactionSchema), resourceController.createTransaction.bind(resourceController));
router.patch('/resources/transactions/:id', authMiddleware.authenticate(), validate(updateResourceTransactionSchema), resourceController.updateTransaction.bind(resourceController));
router.delete('/resources/transactions/:id', authMiddleware.authenticate(), resourceController.deleteTransaction.bind(resourceController));
router.get('/resources/:id/transactions', authMiddleware.authenticate(), validate(getResourceTransactionsSchema), resourceController.getTransactions.bind(resourceController));
router.get('/marketplace/listings', resourceController.getMarketplaceListings.bind(resourceController));
router.patch('/marketplace/listings/:id/featured', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), resourceController.setMarketplaceFeatured.bind(resourceController));
router.get('/users/me/transactions', authMiddleware.authenticate(), resourceController.getMyTransactions.bind(resourceController));

// Posts routes
router.get('/posts/feed', authMiddleware.optionalAuth(), postController.getFeed.bind(postController));
router.get('/posts/popular', authMiddleware.optionalAuth(), postController.getPopularPosts.bind(postController));
router.get('/posts/my-posts', authMiddleware.authenticate(), postController.getMyPosts.bind(postController));
router.get('/posts/:id', authMiddleware.optionalAuth(), postController.getById.bind(postController));
router.get('/posts/:id/versions', authMiddleware.optionalAuth(), postController.getVersions.bind(postController));
router.put('/posts/:id', authMiddleware.authenticate(), postController.update.bind(postController));
router.delete('/posts/:id', authMiddleware.authenticate(), postController.delete.bind(postController));
router.get('/posts/:id/comments', authMiddleware.optionalAuth(), postController.getPostComments.bind(postController));
router.post('/posts/:id/comments', authMiddleware.authenticate(), postController.addComment.bind(postController));
router.post('/posts/upload', authMiddleware.authenticate(), postsTempMulter.array('files'), postController.uploadMedia.bind(postController));

// Posts additional routes
router.post('/posts/:id/pin', authMiddleware.authenticate(), postController.pinPost.bind(postController));
router.delete('/posts/:id/pin', authMiddleware.authenticate(), postController.unpinPost.bind(postController));
router.get('/posts/search', authMiddleware.optionalAuth(), postController.searchPosts.bind(postController));
router.get('/posts/stats', authMiddleware.optionalAuth(), postController.getStats.bind(postController));

// Post approval routes
router.post('/posts/:id/approve', authMiddleware.authenticate(), postController.approvePost.bind(postController));
router.post('/posts/:id/reject', authMiddleware.authenticate(), postController.rejectPost.bind(postController));
router.delete('/posts/:id/owner', authMiddleware.authenticate(), postController.deletePostByOwner.bind(postController));
router.get('/posts/pending-approval', authMiddleware.authenticate(), postController.getPendingApprovalPosts.bind(postController));

// Public legacy aliases
router.get('/public/posts', authMiddleware.optionalAuth(), postController.getAll.bind(postController));
router.get('/public/posts/:id', authMiddleware.optionalAuth(), postController.getById.bind(postController));
router.get('/public/projects/:id', projectController.getById.bind(projectController));
router.get('/public/activities/:id', activityController.getById.bind(activityController));
router.get('/public/activitys/:id', activityController.getById.bind(activityController));
router.get('/public/resources/:id', resourceController.getById.bind(resourceController));

// Posts interactions
router.post('/posts/:id/like', authMiddleware.authenticate(), interactionController.likePost.bind(interactionController));
router.delete('/posts/:id/like', authMiddleware.authenticate(), interactionController.unlikePost.bind(interactionController));
router.post('/posts/:id/comment', authMiddleware.authenticate(), interactionController.commentPost.bind(interactionController));
router.post('/posts/:id/share', authMiddleware.authenticate(), interactionController.sharePost.bind(interactionController));

// Comment interactions
router.get('/resources/:id/comments', interactionController.getResourceComments.bind(interactionController));
router.post('/comments/:id/like', authMiddleware.authenticate(), interactionController.likeComment.bind(interactionController));
router.delete('/comments/:id/like', authMiddleware.authenticate(), interactionController.unlikeComment.bind(interactionController));

// Bookmark interactions
router.post('/projects/:id/bookmark', authMiddleware.authenticate(), interactionController.bookmarkEntity.bind(interactionController));
router.delete('/projects/:id/bookmark', authMiddleware.authenticate(), interactionController.unbookmarkEntity.bind(interactionController));
router.get('/projects/:id/bookmark', authMiddleware.authenticate(), interactionController.isBookmarked.bind(interactionController));
router.get('/bookmarks', authMiddleware.authenticate(), interactionController.getBookmarks.bind(interactionController));

router.post('/activities/:id/bookmark', authMiddleware.authenticate(), interactionController.bookmarkEntity.bind(interactionController));
router.delete('/activities/:id/bookmark', authMiddleware.authenticate(), interactionController.unbookmarkEntity.bind(interactionController));
router.get('/activities/:id/bookmark', authMiddleware.authenticate(), interactionController.isBookmarked.bind(interactionController));

router.post('/resources/:id/bookmark', authMiddleware.authenticate(), interactionController.bookmarkEntity.bind(interactionController));
router.delete('/resources/:id/bookmark', authMiddleware.authenticate(), interactionController.unbookmarkEntity.bind(interactionController));
router.get('/resources/:id/bookmark', authMiddleware.authenticate(), interactionController.isBookmarked.bind(interactionController));

router.post('/posts/:id/bookmark', authMiddleware.authenticate(), interactionController.bookmarkEntity.bind(interactionController));
router.delete('/posts/:id/bookmark', authMiddleware.authenticate(), interactionController.unbookmarkEntity.bind(interactionController));
router.get('/posts/:id/bookmark', authMiddleware.authenticate(), interactionController.isBookmarked.bind(interactionController));

// Comment update/delete
router.patch('/projects/:id/comments/:commentId', authMiddleware.authenticate(), interactionController.updateComment.bind(interactionController));
router.delete('/projects/:id/comments/:commentId', authMiddleware.authenticate(), interactionController.deleteComment.bind(interactionController));
router.patch('/activities/:id/comments/:commentId', authMiddleware.authenticate(), interactionController.updateComment.bind(interactionController));
router.delete('/activities/:id/comments/:commentId', authMiddleware.authenticate(), interactionController.deleteComment.bind(interactionController));
router.patch('/resources/:id/comments/:commentId', authMiddleware.authenticate(), interactionController.updateComment.bind(interactionController));
router.delete('/resources/:id/comments/:commentId', authMiddleware.authenticate(), interactionController.deleteComment.bind(interactionController));
router.patch('/posts/:id/comments/:commentId', authMiddleware.authenticate(), interactionController.updateComment.bind(interactionController));
router.delete('/posts/:id/comments/:commentId', authMiddleware.authenticate(), interactionController.deleteComment.bind(interactionController));

// Settings routes
router.get('/settings', settingsController.getAllSystemSettings.bind(settingsController));
router.get('/settings/logo', settingsController.getSystemLogo.bind(settingsController));
router.post('/settings/logo', authMiddleware.authenticate(), logoMulter.single('file'), settingsController.uploadLogo.bind(settingsController));
router.patch('/settings/logo', authMiddleware.authenticate(), settingsController.deleteSystemLogo.bind(settingsController));
router.get('/settings/:key', settingsController.getSystemSetting.bind(settingsController));
router.patch('/settings/:key', settingsController.setSystemSetting.bind(settingsController));
router.get('/users/me/settings', authMiddleware.authenticate(), settingsController.getUserSettings.bind(settingsController));
router.put('/users/me/settings', authMiddleware.authenticate(), settingsController.updateUserSettings.bind(settingsController));
router.get('/users/me/settings/:key', authMiddleware.authenticate(), settingsController.getUserSettingByKey.bind(settingsController));
router.get('/users/:id/settings', authMiddleware.authenticate(), settingsController.getUserSettingsById.bind(settingsController));
router.put('/users/:id/settings', authMiddleware.authenticate(), settingsController.updateUserSettingsById.bind(settingsController));

// User follow routes
router.post('/users/:id/follow', authMiddleware.authenticate(), userController.followUser.bind(userController));
router.delete('/users/:id/follow', authMiddleware.authenticate(), userController.unfollowUser.bind(userController));
router.get('/users/:id/following', userController.getFollowing.bind(userController));
router.get('/users/:id/followers', userController.getFollowers.bind(userController));
router.get('/users/:id/following/check', authMiddleware.authenticate(), userController.isFollowing.bind(userController));
router.get('/users/:id/masked', authMiddleware.authenticate(), userController.getMaskedUserData.bind(userController));
router.put('/users/:id/masking', authMiddleware.authenticate(), userController.toggleMasking.bind(userController));
router.put('/users/:id/display-name', authMiddleware.authenticate(), userController.updateDisplayName.bind(userController));
router.put('/users/:id', authMiddleware.authenticate(), userController.updateUser.bind(userController));
router.post('/users/:id/avatar', authMiddleware.authenticate(), resolveUserId, usersAvatarMulter.single('file'), userController.uploadAvatar.bind(userController));
router.delete('/users/:id/avatar', authMiddleware.authenticate(), userController.deleteAvatar.bind(userController));
router.get('/users/:id/avatar', userController.getAvatar.bind(userController));
router.get('/users/:id/avatar-thumb', userController.getAvatarThumb.bind(userController));
router.post('/users/:id/cover', authMiddleware.authenticate(), resolveUserId, usersCoverMulter.single('file'), userController.uploadCover.bind(userController));
router.delete('/users/:id/cover', authMiddleware.authenticate(), userController.deleteCover.bind(userController));
router.get('/users/:id/cover', userController.getCover.bind(userController));
router.get('/users/public', userController.getPublicUsers.bind(userController));
router.get('/users/search', userController.searchUsers.bind(userController));
router.get('/users/online', userController.getOnlineUsers.bind(userController));
router.get('/users/:id', userController.getUserById.bind(userController));
router.get('/users/me/assignments', authMiddleware.authenticate(), userController.getMyAssignments.bind(userController));
router.patch('/users/me/assignments/:id/masking', authMiddleware.authenticate(), userController.updateMyAssignmentMasking.bind(userController));
router.get('/users/:id/team', authMiddleware.optionalAuth(), userController.getLegalEntityTeam.bind(userController));
router.get('/users/:id/legal-memberships', authMiddleware.optionalAuth(), userController.getUserLegalTeamMemberships.bind(userController));
router.post('/users/:id/team', authMiddleware.authenticate(), validate(addLegalEntityTeamMemberSchema), userController.addLegalEntityTeamMember.bind(userController));
router.patch('/users/:id/team/:memberId', authMiddleware.authenticate(), validate(updateLegalEntityTeamMemberSchema), userController.updateLegalEntityTeamMember.bind(userController));
router.delete('/users/:id/team/:memberId', authMiddleware.authenticate(), userController.deleteLegalEntityTeamMember.bind(userController));

// Network routes
router.get('/network/suggestions', authMiddleware.authenticate(), userController.getNetworkSuggestions.bind(userController));

// AI Assistant routes
router.get('/ai/projects/:projectId/health', authMiddleware.authenticate(), aiAssistantController.getProjectHealth.bind(aiAssistantController));
router.get('/ai/projects/:projectId/overdue', authMiddleware.authenticate(), aiAssistantController.getOverdueActivities.bind(aiAssistantController));
router.get('/ai/projects/:projectId/team', authMiddleware.authenticate(), aiAssistantController.getTeamAnalysis.bind(aiAssistantController));
router.get('/ai/:entityType/:entityId/documents', authMiddleware.authenticate(), aiAssistantController.getDocumentReview.bind(aiAssistantController));
router.get('/ai/projects/:projectId/insights', authMiddleware.authenticate(), aiAssistantController.getInsights.bind(aiAssistantController));
router.get('/ai/projects/:projectId/actions', authMiddleware.authenticate(), aiAssistantController.getQuickActions.bind(aiAssistantController));
router.get('/ai/projects/:projectId/report', authMiddleware.authenticate(), aiAssistantController.generateReport.bind(aiAssistantController));

// Ads routes
router.get('/admin/ads', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.getAllAds.bind(adsController));
router.get('/ads/active', adsController.getActiveAds.bind(adsController));
router.get('/ads/targeting-context', authMiddleware.authenticate(), adsController.getTargetingContext.bind(adsController));
router.get('/ads/targeting-profile', authMiddleware.authenticate(), adsController.getTargetingProfile.bind(adsController));
router.put('/ads/targeting-profile', authMiddleware.authenticate(), adsController.updateTargetingProfile.bind(adsController));
router.get('/ads/:id([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})', adsController.getAdById.bind(adsController));
router.post('/admin/ads', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.createAd.bind(adsController));
router.put('/admin/ads/:id', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.updateAd.bind(adsController));
router.delete('/admin/ads/:id', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.deleteAd.bind(adsController));
router.post('/admin/ads/reorder', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.reorderAds.bind(adsController));
router.post('/ads/:id/views', adsController.incrementAdViews.bind(adsController));
router.post('/ads/:id/clicks', adsController.incrementAdClicks.bind(adsController));
router.post('/ads/:id/events', adsController.recordAdEvent.bind(adsController));
router.get('/admin/ads/report', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.getAdsReport.bind(adsController));

// Slideshow routes
router.get('/admin/slideshow', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.getAllSlides.bind(adsController));
router.get('/slideshow/active', adsController.getActiveSlides.bind(adsController));
router.get('/slideshow/:id([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})', adsController.getSlideById.bind(adsController));
router.post('/admin/slideshow', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.createSlide.bind(adsController));
router.put('/admin/slideshow/:id', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.updateSlide.bind(adsController));
router.delete('/admin/slideshow/:id', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.deleteSlide.bind(adsController));
router.post('/admin/slideshow/reorder', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), adsController.reorderSlides.bind(adsController));
router.post('/ads/upload', authMiddleware.authenticate(), adsMulter.array('images'), adsController.uploadAds.bind(adsController));
router.post('/slideshow/upload', authMiddleware.authenticate(), slideshowMulter.array('images'), adsController.uploadSlideshow.bind(adsController));

// Messaging routes
router.get('/messages/conversations', authMiddleware.authenticate(), messagingController.getConversations.bind(messagingController));
router.get('/messages/conversations/:id', authMiddleware.authenticate(), messagingController.getConversation.bind(messagingController));
router.post('/messages/conversations', authMiddleware.authenticate(), messagingController.createConversation.bind(messagingController));
router.delete('/messages/conversations/:id', authMiddleware.authenticate(), messagingController.deleteConversation.bind(messagingController));
router.get('/messages/conversations/:conversationId/messages', authMiddleware.authenticate(), messagingController.getMessages.bind(messagingController));
router.post('/messages/conversations/:conversationId/messages', authMiddleware.authenticate(), messagingController.sendMessage.bind(messagingController));
router.post('/messages/conversations/:conversationId/messages/attachments', authMiddleware.authenticate(), messagingController.sendMessageWithAttachments.bind(messagingController));
router.put('/messages/:messageId', authMiddleware.authenticate(), messagingController.editMessage.bind(messagingController));
router.delete('/messages/:messageId', authMiddleware.authenticate(), messagingController.deleteMessage.bind(messagingController));
router.post('/messages/:messageId/read', authMiddleware.authenticate(), messagingController.markAsRead.bind(messagingController));
router.get('/messages/with/:userId', authMiddleware.authenticate(), messagingController.getConversationWithUser.bind(messagingController));

// Labor routes
router.get('/labor', authMiddleware.authenticate(), laborController.getAll.bind(laborController));
router.get('/labor/:id', authMiddleware.authenticate(), laborController.getById.bind(laborController));
router.post('/labor', authMiddleware.authenticate(), laborController.create.bind(laborController));
router.put('/labor/:id', authMiddleware.authenticate(), laborController.update.bind(laborController));
router.delete('/labor/:id', authMiddleware.authenticate(), laborController.delete.bind(laborController));
router.get('/labor/summary', authMiddleware.authenticate(), laborController.getSummary.bind(laborController));
router.post('/projects/:id/labor', authMiddleware.authenticate(), laborController.createForProject.bind(laborController));
router.get('/projects/:id/labor', laborController.getForProject.bind(laborController));
router.post('/activities/:id/labor', authMiddleware.authenticate(), laborController.createForActivity.bind(laborController));
router.get('/activities/:id/labor', laborController.getForActivity.bind(laborController));

// Document routes
router.get('/documents', documentController.getAll.bind(documentController));
router.get('/documents/:id', documentController.getById.bind(documentController));
router.post('/documents', authMiddleware.authenticate(), documentsMulter.single('file'), documentController.create.bind(documentController));
router.put('/documents/:id', authMiddleware.authenticate(), documentController.update.bind(documentController));
router.delete('/documents/:id', authMiddleware.authenticate(), documentController.delete.bind(documentController));
router.post('/documents/:id/viewers', authMiddleware.authenticate(), documentController.addViewer.bind(documentController));
router.delete('/documents/:id/viewers/:userId', authMiddleware.authenticate(), documentController.removeViewer.bind(documentController));
router.post('/projects/:id/documents', authMiddleware.authenticate(), projectsDocMulter.single('file'), documentController.createForProject.bind(documentController));
router.get('/projects/:id/documents', documentController.getForProject.bind(documentController));
router.get('/activities/:id/documents', documentController.getForActivity.bind(documentController));
router.get('/resources/:id/documents', documentController.getForResource.bind(documentController));
router.post('/users/:id/documents', authMiddleware.authenticate(), usersDocMulter.single('file'), documentController.createForUser.bind(documentController));
router.get('/users/:id/documents', documentController.getForUser.bind(documentController));

// Comment update/delete
router.patch('/comments/:id', authMiddleware.authenticate(), interactionController.updateComment.bind(interactionController));
router.delete('/comments/:id', authMiddleware.authenticate(), interactionController.deleteComment.bind(interactionController));

router.get('/:type/:id/shares', interactionController.getShares.bind(interactionController));
router.get('/:type/:id/shares/recipients', interactionController.getEntityShareRecipients.bind(interactionController));
router.get('/users/me/bookmarks', authMiddleware.authenticate(), interactionController.getBookmarks.bind(interactionController));
router.get('/users/:userId/likes', interactionController.getUserLikes.bind(interactionController));
router.get('/:type/:id/enrich', interactionController.enrichEntity.bind(interactionController));

router.get('/geocoding/reverse', geocodingController.reverse.bind(geocodingController));
router.get('/geocoding/search', geocodingController.search.bind(geocodingController));

router.get('/plans', planController.getAllPlans.bind(planController));
router.get('/users/me/plan', authMiddleware.authenticate(), planController.getMyPlan.bind(planController));
router.post('/users/upgrade', authMiddleware.authenticate(), planController.upgradePlan.bind(planController));

export default router;
