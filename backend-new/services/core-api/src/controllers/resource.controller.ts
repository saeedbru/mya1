import { Request, Response, NextFunction } from 'express';
import ResourceService from '../services/resource.service';
import SmartPostService from '../services/smart-post.service';
import { isForbiddenAssignmentRole, isForbiddenRoleChange } from '@a1/role-rules';
import { getDatabase } from '@shared/database/connection';
import { CreateResourceData, UpdateResourceData, ResourceFilters, ResourceUser, ResourceTransactionFilters } from '../types/resource.types';
import { ActivityAssignment } from '../types/activity.types';
import permissionService from '@shared/services/permission.service';
import assignmentService from '@shared/services/assignment.service';
import { getRequestLocale } from '@shared/middleware/locale.middleware';
import inboxService from '@shared/services/inbox.service';
import { getUserDisplayName } from '@shared/services/masking.service';
import { i18nService } from '@shared/i18n/i18n.service';
import { sendAssignmentNotifications } from '../services/assignment-notification.service';

class ResourceController {
  private resourceService: ResourceService;
  private smartPostService: SmartPostService;
  private db;

  constructor() {
    this.db = getDatabase();
    this.resourceService = new ResourceService(this.db);
    this.smartPostService = new SmartPostService();
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters: ResourceFilters = {
        type: req.query.type as string,
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        project_id: req.query.project_id as string,
        activity_id: req.query.activity_id as string,
        creator_id: req.query.creator_id as string,
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20,
        editableOnly: req.query.editableOnly === 'true',
      };

      const user = req.user;
      const resources = await this.resourceService.getAll(filters, user?.userId);
      const count = await this.resourceService.count(filters, user?.userId);
      const limit = filters.limit || 20;

      // Check if legacy path (without /api/v1 prefix) - return array directly for compatibility
      const isLegacyPath = !req.path.startsWith('/api/v1');

      if (isLegacyPath) {
        res.json(resources);
      } else {
        res.json({
          data: resources,
          pagination: {
            page: filters.page,
            limit,
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        });
      }
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const resource = await this.resourceService.getById(id);

      if (!resource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      // Apply permission-based masking
      const user = permissionService.getUserFromRequest(req);
      const maskedResource = permissionService.applyResourceMasking(resource, user);

      if (!maskedResource) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to view this resource'
        });
        return;
      }

      if (Array.isArray(maskedResource.users)) {
        maskedResource.users = maskedResource.users.filter((member: ResourceUser) => permissionService.canViewRole({
          ...member,
          targetUserId: member.targetUserId || member.userId || member.assignment?.targetUserId,
          masking: member.assignment?.masking || member.masking,
        }, user, resource));
      }

      res.json(maskedResource);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId || 'default-user';
      const userEmail = req.user?.email || 'default@example.com';
      const locale = getRequestLocale(req);

      const data: CreateResourceData = req.body;
      const resource = await this.resourceService.create(data, userId, userEmail, locale);
      const provider = (resource.users || []).find((member) => String(member.role || '').toLowerCase() === 'provider');
      const providerUserId = provider?.userId || provider?.id;
      if (providerUserId && String(providerUserId) !== String(userId)) {
        try {
          await inboxService.createResourceAssignmentNotification(
            resource.id,
            resource.title,
            String(providerUserId),
            provider.email || '',
            userId,
            userEmail,
            getUserDisplayName(req.user, userEmail),
            provider.role || provider.displayRole || 'provider',
            locale
          );
        } catch (inboxError) {
          console.error('Failed to create resource provider inbox notification:', inboxError);
        }
        try {
          await sendAssignmentNotifications({
            entityType: 'resource',
            entityId: resource.id,
            entityName: resource.title,
            targetUserId: String(providerUserId),
            assignedByUserId: userId,
            assignedByEmail: userEmail,
            role: provider.role || provider.displayRole || 'provider',
            locale,
          });
        } catch (notificationError) {
          console.error('Failed to send resource provider assignment notification:', notificationError);
        }
      }

      res.status(201).json(resource);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data: UpdateResourceData = req.body;

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to edit this resource'
        });
        return;
      }

      const resource = await this.resourceService.update(id, data);

      if (!resource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      res.json(resource);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      // Check if user has permission to delete
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canDeleteResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to delete this resource'
        });
        return;
      }

      const deleted = await this.resourceService.delete(id);

      if (!deleted) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      res.json({ message: 'Resource deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getByProjectId(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { projectId } = req.params;
      const isDeliverable = req.query.isDeliverable === 'true' ? true : req.query.isDeliverable === 'false' ? false : undefined;
      const resources = await this.resourceService.getByProjectId(projectId, isDeliverable);

      res.json(resources);
    } catch (error) {
      next(error);
    }
  }

  async getByActivityId(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { activityId } = req.params;
      const isDeliverable = req.query.isDeliverable === 'true' ? true : req.query.isDeliverable === 'false' ? false : undefined;
      const resources = await this.resourceService.getByActivityId(activityId, isDeliverable);

      res.json(resources);
    } catch (error) {
      next(error);
    }
  }

  async updateVisibility(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { visibility } = req.body;

      if (!['public', 'private', 'hidden'].includes(visibility)) {
        res.status(400).json({
          error: 'INVALID_VISIBILITY',
          message: 'Visibility must be public, private, or hidden'
        });
        return;
      }

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update this resource'
        });
        return;
      }

      const resource = await this.resourceService.updateVisibility(id, visibility);

      if (!resource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      res.json(resource);
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!['draft', 'active', 'completed', 'archived'].includes(status)) {
        const locale = getRequestLocale(req);
        res.status(400).json({
          error: 'INVALID_STATUS',
          message: i18nService.t('error.invalid_status', locale) || 'Invalid status'
        });
        return;
      }

      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update this resource'
        });
        return;
      }

      const resource = await this.resourceService.updateStatus(id, status);

      if (!resource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      res.json(resource);
    } catch (error) {
      next(error);
    }
  }

  async addDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const file = req.file as Express.Multer.File | undefined;

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to add documents to this resource'
        });
        return;
      }

      if (file) {
        const fileUrl = `/uploads/resources/${id}/documents/${file.filename}`;
        const title = req.body?.title || file.originalname || 'Untitled';
        const description = req.body?.description || null;
        const visibility = req.body?.visibility || 'public';
        const docs = await this.resourceService.addDocument(id, {
          file: fileUrl,
          title,
          description,
          visibility,
          mime_type: file.mimetype,
          file_size: file.size,
          file_name: file.originalname,
          uploadedBy: req.user?.userId || 'User'
        });
        res.json({ data: docs });
        return;
      }

      const body = {
        ...req.body,
        uploadedBy: req.user?.userId || 'User',
      };

      const docs = await this.resourceService.addDocument(id, body);
      res.json({ data: docs });
    } catch (error) {
      next(error);
    }
  }

  async removeDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, docId } = req.params;

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to remove documents from this resource'
        });
        return;
      }

      const docs = await this.resourceService.removeDocument(id, docId);
      res.json({ data: docs });
    } catch (error) {
      next(error);
    }
  }

  async uploadDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { files } = req.body;
      const uploadedBy = req.user?.username || 'User';

      if (!files || !Array.isArray(files) || files.length === 0) {
        res.status(400).json({
          error: 'NO_FILES',
          message: 'No files provided'
        });
        return;
      }

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to upload documents to this resource'
        });
        return;
      }

      const docs = await this.resourceService.uploadDocuments(id, files, uploadedBy);
      res.json({ data: docs, message: 'Documents uploaded successfully' });
    } catch (error) {
      next(error);
    }
  }

  async addImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { filename } = req.body;
      const images = await this.resourceService.addImage(id, filename);
      res.json({ data: images });
    } catch (error) {
      next(error);
    }
  }

  async removeImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, filename } = req.params;
      const images = await this.resourceService.removeImage(id, filename);
      res.json({ data: images });
    } catch (error) {
      next(error);
    }
  }

  async addAlbumImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { url, filename } = req.body;

      if (!url && !filename) {
        res.status(400).json({
          error: 'MISSING_REQUIRED_FIELDS',
          message: 'url or filename is required'
        });
        return;
      }

      const imageUrl = url || filename;
      const imageAlbum = await this.resourceService.addAlbumImage(id, imageUrl);

      res.json({ data: imageAlbum, message: 'Image added to album successfully' });
    } catch (error) {
      next(error);
    }
  }

  async removeAlbumImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { imageUrl } = req.body;

      if (!imageUrl) {
        res.status(400).json({
          error: 'MISSING_REQUIRED_FIELD',
          message: 'imageUrl is required in request body'
        });
        return;
      }

      const imageAlbum = await this.resourceService.removeAlbumImage(id, imageUrl);
      res.json({ data: imageAlbum, message: 'Image removed from album successfully' });
    } catch (error) {
      next(error);
    }
  }

  async uploadImages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { files } = req.body;
      const uploadedBy = req.user?.username || 'User';

      if (!files || !Array.isArray(files) || files.length === 0) {
        res.status(400).json({
          error: 'NO_FILES',
          message: 'No files provided'
        });
        return;
      }

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to upload images to this resource'
        });
        return;
      }

      const images = await this.resourceService.uploadImages(id, files, uploadedBy);
      res.json({ data: images, message: 'Images uploaded successfully' });
    } catch (error) {
      next(error);
    }
  }

  async updateCoverImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const multerFile = req.file as Express.Multer.File | undefined;
      const bodyFile = req.body?.file;
      const uploadedBy = req.user?.username || 'User';

      let file: string | undefined;
      let originalName: string | undefined;
      let mimeType: string | undefined;

      if (multerFile) {
        file = `/uploads/resources/${id}/${multerFile.filename}`;
        originalName = multerFile.originalname;
        mimeType = multerFile.mimetype;
      } else if (bodyFile && req.body.originalName && req.body.mimeType) {
        file = bodyFile;
        originalName = req.body.originalName;
        mimeType = req.body.mimeType;
      } else {
        res.status(400).json({
          error: 'MISSING_REQUIRED_FIELDS',
          message: 'file, originalName, and mimeType are required'
        });
        return;
      }

      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update cover image for this resource'
        });
        return;
      }

      if (!file || !originalName || !mimeType) {
        res.status(400).json({
          error: 'MISSING_REQUIRED_FIELDS',
          message: 'file, originalName, and mimeType are required'
        });
        return;
      }

      const coverUrl = await this.resourceService.updateCoverImage(id, file, originalName, mimeType, uploadedBy, multerFile?.path, multerFile?.size);
      res.json({ file_url: coverUrl });
    } catch (error) {
      next(error);
    }
  }

  async uploadMedia(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      const file = req.file as Express.Multer.File | undefined;

      if (!file) {
        res.status(400).json({
          error: 'NO_FILE',
          message: 'Media file is required'
        });
        return;
      }

      const mediaUrl = `/uploads/resources/${id}/${file.filename}`;
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to upload media for this resource'
        });
        return;
      }

      try {
        await this.db.query(
          `INSERT INTO media_files (original_name, file_name, mime_type, file_size, file_type, storage_type, file_path, file_url, uploaded_by, resource_id, is_public)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            file.originalname,
            file.filename,
            file.mimetype,
            file.size,
            file.mimetype.startsWith('video') ? 'video' : 'image',
            'local',
            file.path,
            mediaUrl,
            user?.username || 'User',
            id,
            true,
          ]
        );
      } catch (err) {
        console.error('Failed to insert media into media_files:', err);
      }

      await this.resourceService.syncPostMedia(id);
      res.json({ file_url: mediaUrl });
    } catch (error) {
      next(error);
    }
  }

  async removeCoverImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to remove cover image from this resource'
        });
        return;
      }

      const coverUrl = await this.resourceService.removeCoverImage(id);
      res.json({ data: { cover_image_url: coverUrl }, message: 'Cover image removed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async addUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const locale = getRequestLocale(req);
      const body = req.body || {};

      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const targetUserId = body.userId || body.targetUserId;
      const user = permissionService.getUserFromRequest(req);
      const isSelfAssign = Boolean(userId) && String(targetUserId || '') === String(userId || '');
      if (!isSelfAssign && !permissionService.canManageResourceUsers(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to manage users for this resource'
        });
        return;
      }

      if (isForbiddenAssignmentRole(body.role, body.displayRole, 'resource')) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }
      const role = body.role;
      const name = body.name || body.userName || '';
      const userEmailBody = body.userEmail || body.targetEmail || userEmail || '';
      const category = body.category || 'team';
      const displayRole = body.displayRole || role;
      const roleStartDate = body.roleStartDate ? String(body.roleStartDate).slice(0, 10) : null;
      const roleEndDate = body.roleEndDate ? String(body.roleEndDate).slice(0, 10) : null;
      const description = typeof body.description === 'string' ? body.description.trim() : (body.description ?? null);

      if (!targetUserId || !role) {
        res.status(400).json({
          error: 'NAME_AND_ROLE_REQUIRED',
          message: 'User and role are required'
        });
        return;
      }

      const normalizedRole = String(role || '').toLowerCase();
      if (normalizedRole === 'provider') {
        const currentUsers = existingResource.users || [];
        const existingProvider = currentUsers.find((u) => String(u.role || '').toLowerCase() === 'provider');
        if (existingProvider && String(existingProvider.userId || '') !== String(targetUserId || '')) {
          res.status(403).json({
            error: 'FORBIDDEN',
            message: 'Resource already has a provider. Use transfer to change provider.'
          });
          return;
        }
      }

      const currentUserId = userId || '';
      const defaultMasking = String(targetUserId || '') === String(currentUserId) ? 'public' : 'private';
      const users = await this.resourceService.addResourceUser(id, targetUserId, role, userEmailBody, name, userId, defaultMasking, locale, category, displayRole, roleStartDate, roleEndDate, description);
      const addedUser = Array.isArray(users) ? users.find((u) => String(u.userId || '') === String(targetUserId || '')) : null;

      try {
        await sendAssignmentNotifications({
          entityType: 'resource',
          entityId: id,
          entityName: existingResource.title || i18nService.t('untitled', locale),
          targetUserId,
          assignedByUserId: userId || '',
          assignedByEmail: userEmail,
          role: displayRole,
          locale,
        });
      } catch (notificationError) {
        console.error('Failed to send resource assignment notifications:', notificationError);
      }

      if (addedUser) {
        res.status(201).json(addedUser);
      } else {
        res.status(201).json({ data: users, message: 'User added successfully' });
      }
    } catch (error) {
      next(error);
    }
  }

  async removeUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, userId } = req.params;

      // Check if user has permission to manage users
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only the primary role or a user with edit access can remove resource users'
        });
        return;
      }

      const users = await this.resourceService.removeResourceUser(id, userId);
      res.json({ data: users, message: 'User removed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async updateAssignmentMasking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { targetUserId, masking, role } = req.body;

      if (!targetUserId || !masking) {
        res.status(400).json({
          error: 'MISSING_REQUIRED_FIELDS',
          message: 'targetUserId and masking are required'
        });
        return;
      }

      const result = await this.resourceService.updateResourceAssignmentMasking(id, targetUserId, masking, role || null);
      res.json({ data: result, message: 'Assignment masking updated successfully' });
    } catch (error) {
      next(error);
    }
  }

  async updateACL(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update ACL for this resource'
        });
        return;
      }

      const acl = await this.resourceService.updateACL(id, req.body);
      res.json({ data: acl });
    } catch (error) {
      next(error);
    }
  }

  async updateAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const body = req.body || {};

      // Check if user has permission to edit
      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canEditResource(user, existingResource)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update assignment for this resource'
        });
        return;
      }

      if (isForbiddenAssignmentRole(body.role, body.displayRole, 'resource')) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const assignment = await this.resourceService.updateAssignment(id, req.body);
      res.json({ data: assignment });
    } catch (error) {
      next(error);
    }
  }

  async updateAssignmentStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { assignmentId, status } = req.body;
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Validate status transition
      const resource = await this.db.query(
        'SELECT * FROM resources WHERE id = $1',
        [id]
      );

      if (!resource.rows[0]) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const assignments: ActivityAssignment[] = resource.rows[0].assignments || [];
      const assignment = assignments.find((a) => a.id === assignmentId);

      if (!assignment) {
        res.status(404).json({
          error: 'ASSIGNMENT_NOT_FOUND',
          message: 'Assignment not found'
        });
        return;
      }

      // Check if user can update this assignment
      if (assignment.userId !== userId && req.user?.role !== 'admin') {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only update your own assignments'
        });
        return;
      }

      // Validate status transition
      if (!assignmentService.canTransitionStatus(assignment.status as string, status)) {
        res.status(400).json({
          error: 'INVALID_STATUS_TRANSITION',
          message: `Cannot transition from ${assignment.status} to ${status}`
        });
        return;
      }

      // Update assignment status
      const updatedAssignments = assignments.map((a) => 
        a.id === assignmentId 
          ? { ...a, status, respondedAt: new Date().toISOString() }
          : a
      );

      await this.db.query(
        'UPDATE resources SET assignments = $1 WHERE id = $2',
        [JSON.stringify(updatedAssignments), id]
      );

      res.json({ success: true, status });
    } catch (error) {
      next(error);
    }
  }

  async getFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters: ResourceFilters = {
        type: req.query.type as string,
        visibility: 'public',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const resources = await this.resourceService.getFeed(filters);
      const count = await this.resourceService.count(filters);
      const limit = filters.limit || 20;

      const isLegacyPath = !req.path.startsWith('/api/v1');

      if (isLegacyPath) {
        res.json(resources);
      } else {
        res.json({
          data: resources,
          pagination: {
            page: filters.page,
            limit,
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        });
      }
    } catch (error) {
      next(error);
    }
  }

  async getPopular(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20;
      const type = req.query.type as string;

      const resources = await this.resourceService.getPopular({ limit, type });

      const isLegacyPath = !req.path.startsWith('/api/v1');

      if (isLegacyPath) {
        res.json(resources);
      } else {
        res.json({
          data: resources
        });
      }
    } catch (error) {
      next(error);
    }
  }

  async getByUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = req.params;
      const filters: ResourceFilters = {
        type: req.query.type as string,
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const resources = await this.resourceService.getByUser(userId, filters);

      const isLegacyPath = !req.path.startsWith('/api/v1');

      if (isLegacyPath) {
        res.json(resources);
      } else {
        res.json({
          data: resources
        });
      }
    } catch (error) {
      next(error);
    }
  }

  async getByDomain(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { domain } = req.params;
      const filters: ResourceFilters = {
        type: req.query.type as string,
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const resources = await this.resourceService.getByDomain(domain, filters);

      const isLegacyPath = !req.path.startsWith('/api/v1');

      if (isLegacyPath) {
        res.json(resources);
      } else {
        res.json({
          data: resources
        });
      }
    } catch (error) {
      next(error);
    }
  }

  async getDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const documents = await this.resourceService.getDocuments(id);
      res.json({ data: documents });
    } catch (error) {
      next(error);
    }
  }

  async getACL(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const acl = await this.resourceService.getACL(id);

      if (!acl) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      res.json({ data: acl });
    } catch (error) {
      next(error);
    }
  }

  async getAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const assignment = await this.resourceService.getAssignments(id);

      if (!assignment) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      res.json({ data: assignment });
    } catch (error) {
      next(error);
    }
  }

  async addLaborRow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      const userName = getUserDisplayName(req.user, 'User');

      const body = {
        ...req.body,
        user_id: req.body.user_id || userId,
        user_name: req.body.user_name || userName
      };

      const row = await this.resourceService.addLaborRow(id, body);
      res.status(201).json({ data: row });
    } catch (error) {
      if ((error as Error).message === 'Resource not found') {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }
      next(error);
    }
  }

  async getLaborRows(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const page = req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1;
      const limit = req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20;

      const rows = await this.resourceService.getLaborRows(id, { page, limit });
      res.json({ data: rows });
    } catch (error) {
      next(error);
    }
  }

  async updateLaborRow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, rowId } = req.params;

      const row = await this.resourceService.updateLaborRow(id, rowId, req.body);
      res.json({ data: row });
    } catch (error) {
      if ((error as Error).message === 'Resource not found') {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }
      if ((error as Error).message === 'Labor row not found') {
        res.status(404).json({
          error: 'LABOR_ROW_NOT_FOUND',
          message: 'Labor row not found'
        });
        return;
      }
      next(error);
    }
  }

  async deleteLaborRow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, rowId } = req.params;

      await this.resourceService.deleteLaborRow(id, rowId);
      res.json({ message: 'Labor row deleted successfully' });
    } catch (error) {
      if ((error as Error).message === 'Resource not found') {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }
      if ((error as Error).message === 'Labor row not found') {
        res.status(404).json({
          error: 'LABOR_ROW_NOT_FOUND',
          message: 'Labor row not found'
        });
        return;
      }
      next(error);
    }
  }

  async downloadResource(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const resource = await this.resourceService.getById(id);
      if (!resource) {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      res.json({ downloadUrl: `/uploads/${id}`, filename: resource.title || 'resource' });
    } catch (error) {
      next(error);
    }
  }

  async trackView(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user;
      const userId = user?.userId;
      const userEmail = user?.email || null;

      if (!userId) {
        res.json({ success: true, views: null, message: 'Guests cannot increment views' });
        return;
      }

      // Insert the unique view atomically. ResourceDetails may request this
      // more than once (for example during React StrictMode remounts), so a
      // SELECT followed by INSERT can race and violate unique_view.
      const insertedView = await this.db.query(
        `INSERT INTO views (entity_type, entity_id, user_id, user_email)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (entity_type, entity_id, user_id) DO NOTHING
         RETURNING id`,
        ['resource', id, userId, userEmail]
      );

      if (insertedView.rows.length === 0) {
        const countResult = await this.db.query(
          'SELECT views FROM resources WHERE id = $1 AND deleted_at IS NULL',
          [id]
        );
        if (countResult.rows.length === 0) {
          res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
          return;
        }
        res.json({ success: true, views: countResult.rows[0].views ?? 0, message: 'Already viewed' });
        return;
      }

      const result = await this.db.query(
        'UPDATE resources SET views = COALESCE(views, 0) + 1 WHERE id = $1 AND deleted_at IS NULL RETURNING views',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      res.json({ success: true, views: result.rows[0].views });
    } catch (error) {
      next(error);
    }
  }

  async unshareResource(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, userId } = req.params;
      await this.resourceService.removeResourceUser(id, userId);
      res.json({ success: true, message: 'Resource unshared successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getSharedResources(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const resources = await this.resourceService.getByUser(userId || '');
      res.json({ data: resources });
    } catch (error) {
      next(error);
    }
  }

  async getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = req.query as unknown as ResourceFilters;
      const resources = await this.resourceService.getAll(filters);
      const count = await this.resourceService.count(filters);
      res.json({
        total: count,
        data: resources
      });
    } catch (error) {
      next(error);
    }
  }

  async searchResources(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const filters = req.query as unknown as ResourceFilters;
      const resources = await this.resourceService.getAll({ ...filters, search: query });
      res.json({ data: resources });
    } catch (error) {
      next(error);
    }
  }

  async duplicateResource(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const resource = await this.resourceService.getById(id);
      if (!resource) {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      const { title, ...rest } = resource;
      const newResource = await this.resourceService.create(
        { ...rest, title: `${title} (Copy)` },
        req.user?.userId || 'default-user',
        req.user?.email || 'default@example.com',
        getRequestLocale(req)
      );
      res.status(201).json(newResource);
    } catch (error) {
      next(error);
    }
  }

  async getVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: _id } = req.params;
      res.json({ data: [] });
    } catch (error) {
      next(error);
    }
  }

  async restoreVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: _id, version: _version } = req.params;
      res.json({ success: true, message: 'Version restored' });
    } catch (error) {
      next(error);
    }
  }

  async getPermissions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const resource = await this.resourceService.getById(id);
      if (!resource) {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      res.json({ data: resource.acl || { view: [], edit: [], delete: [] } });
    } catch (error) {
      next(error);
    }
  }

  async updateTeamMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, memberId } = req.params;
      const { role, name, email, roleStartDate, roleEndDate, description } = req.body;
      const hasRoleStartDate = Object.prototype.hasOwnProperty.call(req.body || {}, 'roleStartDate');
      const hasRoleEndDate = Object.prototype.hasOwnProperty.call(req.body || {}, 'roleEndDate');
      const hasDescription = Object.prototype.hasOwnProperty.call(req.body || {}, 'description');

      if (!role && !hasRoleStartDate && !hasRoleEndDate && !hasDescription && !name && !email) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Role or details are required'
        });
        return;
      }

      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      const canManage = permissionService.canManageResourceUsers(user, existingResource);

      const currentUsers = existingResource.users || [];
      const memberIndex = currentUsers.findIndex((u) => String(u.userId) === String(memberId));
      if (memberIndex < 0) {
        res.status(404).json({
          error: 'MEMBER_NOT_FOUND',
          message: 'Team member not found'
        });
        return;
      }

      const isSelf = String(currentUsers[memberIndex].userId || '') === String(user?.userId || '');
      const isSelfDetailsOnly = isSelf && !role && !name && !email && (hasRoleStartDate || hasRoleEndDate || hasDescription);
      if (!canManage && !isSelfDetailsOnly) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to manage users for this resource'
        });
        return;
      }

      if (role && isForbiddenRoleChange(role, undefined, currentUsers[memberIndex].role, 'resource')) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const currentMember = currentUsers[memberIndex];
      const currentUserId = user?.userId || '';
      const nextRole = role ?? currentMember.role;
      const roleChanged = !!role && String(currentMember.role || '').trim().toLowerCase() !== String(role).trim().toLowerCase();
      const updatedUsers = [...currentUsers];
      updatedUsers[memberIndex] = {
        ...currentMember,
        role: nextRole,
        ...(hasRoleStartDate ? { roleStartDate: roleStartDate ? String(roleStartDate).slice(0, 10) : null } : {}),
        ...(hasRoleEndDate ? { roleEndDate: roleEndDate ? String(roleEndDate).slice(0, 10) : null } : {}),
        ...(hasDescription ? { description: typeof description === 'string' ? description.trim() : (description ?? '') } : {}),
        ...(roleChanged && String(currentMember.userId || '') !== String(currentUserId)
          ? { assignment: { ...currentMember.assignment, masking: 'private' } }
          : {}),
        ...(name ? { username: name } : {}),
        ...(email ? { email } : {}),
      };

      const updated = await this.resourceService.update(id, { users: updatedUsers });
      if (roleChanged && currentMember.userId && currentUserId && String(currentMember.userId) !== String(currentUserId)) {
        const locale = getRequestLocale(req);
        const actorEmail = req.user?.email || '';
        try {
          await inboxService.createResourceAssignmentNotification(
            id,
            existingResource.title,
            currentMember.userId,
            currentMember.email || '',
            currentUserId,
            actorEmail,
            getUserDisplayName(user, actorEmail),
            role,
            locale
          );
        } catch (inboxError) {
          console.error('Failed to create resource role-change inbox entry:', inboxError);
        }
        try {
          await sendAssignmentNotifications({
            entityType: 'resource',
            entityId: id,
            entityName: existingResource.title,
            targetUserId: currentMember.userId,
            assignedByUserId: currentUserId,
            assignedByEmail: actorEmail,
            role,
            locale,
          });
        } catch (notificationError) {
          console.error('Failed to send resource role-change notifications:', notificationError);
        }
      }
      res.json({ data: updated?.users?.[memberIndex] || updatedUsers[memberIndex] });
    } catch (error) {
      next(error);
    }
  }

  async updateTeamMemberMasking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, memberId } = req.params;
      const { masking } = req.body;

      if (!masking || !['public', 'private', 'rejected'].includes(masking)) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Valid masking value is required (public, private, rejected)'
        });
        return;
      }

      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      const currentUserId = user?.userId || '';
      const currentUsers = existingResource.users || [];
      const member =
        currentUsers.find((u) => u?.id && String(u.id) === String(memberId)) ||
        currentUsers.find((u) => String(u.userId) === String(memberId));

      if (!member) {
        res.status(404).json({
          error: 'MEMBER_NOT_FOUND',
          message: 'Team member not found'
        });
        return;
      }

      const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
      const isSelf = String(member.userId || '') === String(currentUserId);
      const canManage = permissionService.canManageResourceUsers(user, existingResource);
      const isManager = isAdmin || canManage;

      if (!isAdmin && !canManage && !isSelf) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update this member masking'
        });
        return;
      }

      if (!isManager && isSelf && String(masking).toLowerCase() === 'rejected') {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only resource managers can set rejected masking'
        });
        return;
      }

      const result = await this.resourceService.updateResourceAssignmentMasking(id, memberId, masking, member.role);
      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }

  async getTeams(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const resource = await this.resourceService.getById(id);
      if (!resource) {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      res.json({ data: resource.users || [] });
    } catch (error) {
      next(error);
    }
  }

  async getImages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const resource = await this.resourceService.getById(id);
      if (!resource) {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      res.json({ data: resource.image_album || resource.images || [] });
    } catch (error) {
      next(error);
    }
  }

  async transferProvider(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { newProviderId } = req.body;

      if (!newProviderId) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'newProviderId is required'
        });
        return;
      }

      const existingResource = await this.resourceService.getById(id);
      if (!existingResource) {
        res.status(404).json({
          error: 'RESOURCE_NOT_FOUND',
          message: 'Resource not found'
        });
        return;
      }

      const user = permissionService.getUserFromRequest(req);
      if (!permissionService.canTransferOwnership(user, existingResource, 'resource')) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only the current provider or an admin can transfer provider role'
        });
        return;
      }

      const currentUsers = existingResource.users || [];
      const currentProvider = currentUsers.find((u) => String(u.role || '').toLowerCase() === 'provider');

      if (!currentProvider) {
        res.status(400).json({
          error: 'NO_PROVIDER',
          message: 'Resource has no provider'
        });
        return;
      }

      const currentUserId = req.user?.userId || '';
      const actorEmail = req.user?.email || '';
      const locale = getRequestLocale(req);
      const updatedResource = await this.resourceService.transferResourceProvider(
        id,
        newProviderId,
        currentProvider.userId as string,
        currentUserId
      );
      if (currentUserId
        && String(newProviderId) !== String(currentUserId)
        && String(newProviderId) !== String(currentProvider.userId || '')) {
        try {
          await inboxService.createResourceAssignmentNotification(
            id,
            existingResource.title,
            newProviderId,
            '',
            currentUserId,
            actorEmail,
            getUserDisplayName(user, actorEmail),
            'provider',
            locale
          );
        } catch (inboxError) {
          console.error('Failed to create resource provider transfer inbox entry:', inboxError);
        }
        try {
          await sendAssignmentNotifications({
            entityType: 'resource',
            entityId: id,
            entityName: existingResource.title,
            targetUserId: newProviderId,
            assignedByUserId: currentUserId,
            assignedByEmail: actorEmail,
            role: 'provider',
            locale,
          });
        } catch (notificationError) {
          console.error('Failed to send resource provider transfer notifications:', notificationError);
        }
      }
      res.json(updatedResource);
    } catch (error) {
      console.error('transferProvider error:', error);
      next(error);
    }
  }

  async listResource(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      const data = req.body;

      const resource = await this.resourceService.listResource(id, data, userId as string);
      res.json(resource);
    } catch (error) {
      if ((error as Error).message === 'Resource not found') {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      if ((error as Error).message === 'Only the creator can list this resource for sale') {
        res.status(403).json({ error: 'FORBIDDEN', message: (error as Error).message });
        return;
      }
      next(error);
    }
  }

  async updateListing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data = req.body;

      const availableItemIndex = data.sell_available_item_index ?? data.reserve_available_item_index ?? data.item_index;
      if (availableItemIndex !== undefined) {
        if (!data.buyer_id) {
          res.status(400).json({ error: 'BUYER_REQUIRED', message: 'Select a buyer for this item' });
          return;
        }
        const action = data.reserve_available_item_index !== undefined ? 'reserve' : 'sell';
        const actor = req.user;
        const result = await this.resourceService.actOnAvailableItem(
          id,
          availableItemIndex,
          action,
          data.buyer_id,
          actor?.userId as string,
          String(actor?.role || '').toLowerCase() === 'admin',
          data.quantity,
          data.sale_amount
        );
        res.status(201).json(result);
        return;
      }

      const resource = await this.resourceService.updateListing(id, data);
      res.json(resource);
    } catch (error) {
      if ((error as Error).message === 'Resource not found') {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      if ((error as Error).message === 'Available item not found') {
        res.status(404).json({ error: 'AVAILABLE_ITEM_NOT_FOUND', message: (error as Error).message });
        return;
      }
      if ((error as Error).message === 'Resource is not available for purchase') {
        res.status(400).json({ error: 'UNAVAILABLE', message: (error as Error).message });
        return;
      }
      if ((error as Error).message === 'Only resource managers can sell or reserve for another buyer') {
        res.status(403).json({ error: 'FORBIDDEN', message: (error as Error).message });
        return;
      }
      if ((error as Error).message === 'The resource owner cannot be selected as the buyer') {
        res.status(400).json({ error: 'INVALID_BUYER', message: (error as Error).message });
        return;
      }
      next(error);
    }
  }

  async unlistResource(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;

      const resource = await this.resourceService.unlistResource(id, userId);
      res.json(resource);
    } catch (error) {
      if ((error as Error).message === 'Resource not found') {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      if ((error as Error).message === 'Only the creator can unlist this resource') {
        res.status(403).json({ error: 'FORBIDDEN', message: (error as Error).message });
        return;
      }
      next(error);
    }
  }

  async createTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const data = req.body;

      const transaction = await this.resourceService.createTransaction(data, userId as string);
      res.status(201).json(transaction);
    } catch (error) {
      if ((error as Error).message === 'Resource not found') {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      if ((error as Error).message === 'You cannot buy your own resource') {
        res.status(403).json({ error: 'FORBIDDEN', message: (error as Error).message });
        return;
      }
      if ((error as Error).message === 'Resource is not available for purchase') {
        res.status(400).json({ error: 'UNAVAILABLE', message: (error as Error).message });
        return;
      }
      next(error);
    }
  }

  async updateTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      if (req.body?.action === 'update_buyer_masking') {
        const actor = permissionService.getUserFromRequest(req);
        const actorId = actor?.userId || actor?.id || '';
        const transaction = await this.resourceService.getTransactionById(id);
        if (!transaction) {
          res.status(404).json({ error: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' });
          return;
        }
        const isBuyer = String(transaction.buyer_id || '') === String(actorId);
        const resource = isBuyer ? null : await this.resourceService.getById(transaction.resource_id);
        const canManage = Boolean(resource && permissionService.canManageResourceUsers(actor, resource));
        if (!isBuyer && !canManage) {
          res.status(403).json({ error: 'FORBIDDEN', message: 'You do not have permission to update this buyer masking' });
          return;
        }
        const updatedTransaction = await this.resourceService.updateTransactionBuyerMasking(
          id,
          actorId,
          req.body.buyer_masking,
          canManage
        );
        if (!updatedTransaction) {
          res.status(404).json({ error: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' });
          return;
        }
        res.json({ transaction: updatedTransaction });
        return;
      }
      if (req.body?.action === 'delete') {
        const actor = req.user;
        const deleted = await this.resourceService.deleteTransaction(
          id,
          (actor?.userId || actor?.id) as string,
          permissionService.isAdmin(actor)
        );
        if (!deleted) {
          res.status(404).json({ error: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' });
          return;
        }
        res.json(deleted);
        return;
      }
      const actor = permissionService.getUserFromRequest(req);
      const actorId = actor?.userId || actor?.id || '';
      const transaction = await this.resourceService.getTransactionById(id);
      if (!transaction) {
        res.status(404).json({ error: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' });
        return;
      }
      const resource = await this.resourceService.getById(transaction.resource_id);
      const resourceUsers = typeof resource?.users === 'string'
        ? JSON.parse(resource.users || '[]')
        : resource?.users || [];
      const isProvider = Array.isArray(resourceUsers) && resourceUsers.some((member) =>
        String(member?.userId || member?.user_id || '') === String(actorId) && String(member?.role || '').toLowerCase() === 'provider'
      );
      if (!resource || (!permissionService.canManageResourceUsers(actor, resource) && !isProvider)) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Only resource managers can update transaction history' });
        return;
      }
      if (req.body?.action === 'update_group_cell') {
        if (req.body.sold_quantity === undefined && req.body.reserved_quantity === undefined && req.body.notes === undefined) {
          res.status(400).json({ error: 'INVALID_GROUP_UPDATE', message: 'Provide one transaction history cell to update' });
          return;
        }
        const result = await this.resourceService.updateTransactionGroupAmounts(
          id,
          req.body.sold_quantity === undefined ? undefined : Number(req.body.sold_quantity),
          req.body.reserved_quantity === undefined ? undefined : Number(req.body.reserved_quantity),
          req.body.notes
        );
        if (!result) {
          res.status(404).json({ error: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' });
          return;
        }
        res.json(result);
        return;
      }
      const result = await this.resourceService.updateTransaction(id, req.body);
      if (!result) {
        res.status(404).json({ error: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' });
        return;
      }
      res.json(result);
    } catch (error) {
      if ((error as Error).message === 'Only resource managers can delete transaction history') {
        res.status(403).json({ error: 'FORBIDDEN', message: (error as Error).message });
        return;
      }
      if ((error as Error).message === 'The listing does not have enough available items for this sale') {
        res.status(400).json({ error: 'UNAVAILABLE', message: (error as Error).message });
        return;
      }
      if ((error as Error).message === 'Cannot add an amount to a group with no transactions of that status') {
        res.status(400).json({ error: 'INVALID_GROUP_TOTAL', message: (error as Error).message });
        return;
      }
      if ((error as Error).message === 'The total must be at least the number of transactions in this group') {
        res.status(400).json({ error: 'INVALID_GROUP_TOTAL', message: (error as Error).message });
        return;
      }
      if ((error as Error).message === 'Use transaction deletion to remove the last amount from a group') {
        res.status(400).json({ error: 'INVALID_GROUP_TOTAL', message: (error as Error).message });
        return;
      }
      next(error);
    }
  }

  async getTransactions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: resourceId } = req.params;
      const filters = req.query as unknown as ResourceTransactionFilters;

      const transactions = await this.resourceService.getTransactions({
        ...filters,
        resource_id: resourceId
      });

      res.json({ data: transactions });
    } catch (error) {
      next(error);
    }
  }

  async deleteTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      const result = await this.resourceService.deleteTransaction(
        req.params.id,
        actor?.userId as string,
        String(actor?.role || '').toLowerCase() === 'admin'
      );
      if (!result) {
        res.status(404).json({ error: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' });
        return;
      }
      res.json(result);
    } catch (error) {
      if ((error as Error).message === 'Only resource managers can delete transaction history') {
        res.status(403).json({ error: 'FORBIDDEN', message: (error as Error).message });
        return;
      }
      next(error);
    }
  }

  async setMarketplaceFeatured(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const isFeatured = Boolean((req.body as any)?.isFeatured ?? (req.body as any)?.is_featured);
      const resource = await this.resourceService.setMarketplaceFeatured(id, isFeatured);
      if (!resource) {
        res.status(404).json({ error: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
        return;
      }
      res.json({ data: resource });
    } catch (error) {
      next(error);
    }
  }

  async getMarketplaceListings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = req.query as unknown as { type?: string; search?: string; status?: string; page?: number; limit?: number };
      const listings = await this.resourceService.getMarketplaceListings(filters);
      res.json({ data: listings });
    } catch (error) {
      next(error);
    }
  }

  async getMyTransactions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const filters = req.query as unknown as ResourceTransactionFilters;

      const asSeller = await this.resourceService.getTransactions({ ...filters, seller_id: userId });
      const asBuyer = await this.resourceService.getTransactions({ ...filters, buyer_id: userId });

      const all = [...asSeller, ...asBuyer].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      res.json({ data: all });
    } catch (error) {
      next(error);
    }
  }
}

export default new ResourceController();
