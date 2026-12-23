import { Request, Response, NextFunction } from 'express';
import ProjectService from '../services/project.service';
import SmartPostService from '../services/smart-post.service';
import { isForbiddenAssignmentRole, isForbiddenRoleChange } from '@a1/role-rules';
import { getDatabase } from '@shared/database/connection';
import { CreateProjectData, UpdateProjectData, ProjectFilters } from '../types/project.types';
import { ActivityAssignment } from '../types/activity.types';
import assignmentService from '@shared/services/assignment.service';
import permissionService from '@shared/services/permission.service';
import { getRequestLocale } from '@shared/middleware/locale.middleware';
import { i18nService } from '@shared/i18n/i18n.service';
import inboxService from '@shared/services/inbox.service';
import { sendAssignmentNotifications } from '../services/assignment-notification.service';

class ProjectController {
  private projectService: ProjectService;
  private smartPostService: SmartPostService;
  private db;

  constructor() {
    this.db = getDatabase();
    this.projectService = new ProjectService(this.db);
    this.smartPostService = new SmartPostService();
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters: ProjectFilters = {
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        project_domain: req.query.project_domain as string,
        search: req.query.search as string,
        creator_id: req.query.creator_id as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20,
        editableOnly: req.query.editableOnly === 'true'
      };

      const user = req.user;
      const projects = await this.projectService.getAll(filters, user?.userId);
      const count = await this.projectService.count(filters, user?.userId);
      const limit = filters.limit || 20;

      // Check if legacy path (without /api/v1 prefix) - return array directly for compatibility
      const isLegacyPath = !req.path.startsWith('/api/v1');
      console.log('DEBUG getAll:', { path: req.path, isLegacyPath, query: req.query });
      if (isLegacyPath) {
          res.json(projects);
        } else {
          res.json({
            data: projects,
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
      const project = await this.projectService.getById(id);

      if (!project) {
        const locale = getRequestLocale(req);
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: i18nService.t('error.project_not_found', locale)
        });
        return;
      }

      const viewer = req.user;

      if (project.team && Array.isArray(project.team)) {
        const maskedTeam = project.team
          .filter((member) => {
            if (!member || typeof member !== 'object') return true;
            const canView = permissionService.canViewRole({
              ...(member.assignment || {}),
              targetUserId: member.assignment?.targetUserId || member.userId || member.user?.id,
              masking: member.assignment?.masking || 'private',
            }, viewer, project);
            return canView;
          })
          .map((member) => {
            if (!member || typeof member !== 'object') return member;
            return { ...member, masked: false };
          });
        project.team = maskedTeam;
      }

      const normalizedProject = {
        ...project,
        ...(project.coverimage ? { coverimage: project.coverimage, cover_image_url: project.coverimage } : {}),
      };

      res.json(normalizedProject);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        const locale = getRequestLocale(req);
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: i18nService.t('error.authentication_required', locale)
        });
        return;
      }

      const body = req.body || {};
      console.log('ProjectController.create body', { 
        projectDomain: body.projectDomain, 
        project_domain: body.project_domain, 
        schedule: body.schedule ? {
          hasSchedule: true,
          milestoneCount: Array.isArray(body.schedule.milestones) ? body.schedule.milestones.length : 0,
          firstMilestone: body.schedule.milestones?.[0] || null,
          milestones: body.schedule.milestones,
        } : { hasSchedule: false }
      });
      
      const legacyTitle = String(body.projectname || '').trim();
      if (!legacyTitle) {
        const locale = getRequestLocale(req);
        res.status(400).json({ error: 'VALIDATION_ERROR', message: i18nService.t('error.project_name_required', locale) });
        return;
      }

      const normalized: CreateProjectData = {
        projectname: legacyTitle,
        description: body.description && typeof body.description === 'object' ? body.description : undefined,
        visibility: body.visibility || 'private',
        status: body.status || 'active',
        planned_start_date: body.planned_start_date || body.schedule?.plannedStartDate || undefined,
        planned_finish_date: body.planned_finish_date || body.schedule?.plannedFinishDate || undefined,
        actual_start_date: body.actual_start_date || body.schedule?.actuals?.startDate || undefined,
        actual_finish_date: body.actual_finish_date || body.schedule?.actuals?.finishDate || undefined,
        budget: body.budget || body.metadata?.budget || undefined,
        currency: body.currency || 'USD',
        location_lat: body.location_lat || body.location?.lat || undefined,
        location_lng: body.location_lng || body.location?.lng || undefined,
        location_address: body.location_address || body.address || body.structured_address?.addressLine || undefined,
        project_domain: body.projectDomain || body.project_domain || undefined,
        structured_address: body.structured_address || (body.address && typeof body.address === 'object' ? body.address : undefined),
        schedule: body.schedule || undefined,
        acl: body.acl || undefined,
        assignment: body.assignment || undefined,
        team: body.team || [],
        image_album: body.image_album || [],
        documents: body.documents || [],
      };

      console.log('ProjectController.create normalized', { projectDomain: normalized.projectDomain, project_domain: normalized.project_domain, schedule: normalized.schedule });

      const locale = getRequestLocale(req);
      const project = await this.projectService.create(normalized, userId, locale);
      const owner = (project.team || []).find((member) =>
        ['project owner', 'owner'].includes(String(member.role || member.displayRole || '').trim().toLowerCase())
      );
      const ownerUserId = owner?.userId || owner?.id;
      if (ownerUserId && String(ownerUserId) !== String(userId)) {
        try {
          await inboxService.createAssignmentNotification(
            'project',
            project.id,
            project.projectname,
            String(ownerUserId),
            owner?.user?.email || '',
            userId,
            req.user?.email || '',
            req.user?.email || null,
            owner.role || owner.displayRole || 'Project Owner',
            locale
          );
        } catch (inboxError) {
          console.error('Failed to create project owner inbox notification:', inboxError);
        }
        try {
          await sendAssignmentNotifications({
            entityType: 'project',
            entityId: project.id,
            entityName: project.projectname,
            targetUserId: String(ownerUserId),
            assignedByUserId: userId,
            assignedByEmail: req.user?.email,
            role: owner.role || owner.displayRole || 'Project Owner',
            locale,
          });
        } catch (notificationError) {
          console.error('Failed to send project owner assignment notification:', notificationError);
        }
      }
      
      res.status(201).json(project);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const body = req.body || {};
      const legacyTitle = String(body.projectname || '').trim();
      const normalizedTitle = legacyTitle;

      const normalized: Record<string, unknown> = {};

      if (normalizedTitle) normalized.projectname = normalizedTitle;
      if (body.description !== undefined && body.description !== null) normalized.description = typeof body.description === 'object' ? body.description : { Objectives: String(body.description) };
      if (body.visibility !== undefined) normalized.visibility = body.visibility;
      if (body.status !== undefined) normalized.status = body.status;
      if (body.planned_start_date !== undefined) normalized.planned_start_date = body.planned_start_date || body.schedule?.plannedStartDate;
      if (body.planned_finish_date !== undefined) normalized.planned_finish_date = body.planned_finish_date || body.schedule?.plannedFinishDate;
      if (body.actual_start_date !== undefined) normalized.actual_start_date = body.actual_start_date || body.schedule?.actuals?.startDate;
      if (body.actual_finish_date !== undefined) normalized.actual_finish_date = body.actual_finish_date || body.schedule?.actuals?.finishDate;
      if (body.budget !== undefined) normalized.budget = body.budget ?? body.metadata?.budget;
      if (body.currency !== undefined) normalized.currency = body.currency;
      if (body.location_lat !== undefined || body.location?.lat !== undefined) normalized.location_lat = body.location_lat ?? body.location?.lat ?? null;
      if (body.location_lng !== undefined || body.location?.lng !== undefined) normalized.location_lng = body.location_lng ?? body.location?.lng ?? null;
      if (body.location_address !== undefined || body.address !== undefined || body.structured_address?.addressLine !== undefined) normalized.location_address = body.location_address || body.address || body.structured_address?.addressLine || null;
      if (body.coverimage !== undefined || body.cover_image_url !== undefined) normalized.cover_image_url = body.coverimage || body.cover_image_url || '';
      if (body.projectDomain !== undefined || body.project_domain !== undefined) normalized.project_domain = body.projectDomain || body.project_domain;
      if (body.structured_address !== undefined) normalized.structured_address = typeof body.structured_address === 'object' ? body.structured_address : (typeof body.address === 'object' ? body.address : undefined);
      if (body.acl !== undefined) normalized.acl = body.acl;
      if (body.assignment !== undefined) normalized.assignment = body.assignment;
      if (body.schedule !== undefined) normalized.schedule = body.schedule;

      console.log('ProjectController.update body.schedule', {
        hasSchedule: 'schedule' in body,
        scheduleKeys: body.schedule ? Object.keys(body.schedule) : [],
        activityMilestoneMap: body.schedule?.activityMilestoneMap,
        milestonesCount: Array.isArray(body.schedule?.milestones) ? body.schedule.milestones.length : 0,
      });
      if (body.team !== undefined) normalized.team = body.team;
      if (body.image_album !== undefined) normalized.image_album = body.image_album;
      if (body.documents !== undefined) normalized.documents = body.documents;

      console.log('ProjectController.update normalized', { hasDocuments: 'documents' in normalized, documentsCount: Array.isArray(normalized.documents) ? normalized.documents.length : 'n/a' });

      const project = await this.projectService.update(id, normalized as unknown as UpdateProjectData);

      if (!project) {
        const locale = getRequestLocale(req);
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: i18nService.t('error.project_not_found', locale)
        });
        return;
      }

      console.log('ProjectController.update response documents', Array.isArray(project?.documents) ? project.documents.map((d) => d.title).join(', ') : 'n/a');
      res.json(project);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user;
      const project = await this.projectService.getById(id);

      if (!project) {
        const locale = getRequestLocale(req);
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: i18nService.t('error.project_not_found', locale)
        });
        return;
      }

      if (!permissionService.canDeleteProject(user, project)) {
        const locale = getRequestLocale(req);
        res.status(403).json({
          error: 'FORBIDDEN',
          message: i18nService.t('error.forbidden', locale) || 'You do not have permission to delete this project'
        });
        return;
      }

      const deleted = await this.projectService.delete(id);

      if (!deleted) {
        const locale = getRequestLocale(req);
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: i18nService.t('error.project_not_found', locale)
        });
        return;
      }

      const locale = getRequestLocale(req);
      res.json({ message: i18nService.t('error.project_deleted', locale) });
    } catch (error) {
      next(error);
    }
  }

  async updateVisibility(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { visibility } = req.body;

      if (!['public', 'private', 'hidden'].includes(visibility)) {
        const locale = getRequestLocale(req);
        res.status(400).json({
          error: 'INVALID_VISIBILITY',
          message: i18nService.t('error.invalid_visibility', locale)
        });
        return;
      }

      const project = await this.projectService.updateVisibility(id, visibility);

      if (!project) {
        const locale = getRequestLocale(req);
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: i18nService.t('error.project_not_found', locale)
        });
        return;
      }

      res.json(project);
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

      const project = await this.projectService.update(id, { status });

      if (!project) {
        const locale = getRequestLocale(req);
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: i18nService.t('error.project_not_found', locale)
        });
        return;
      }

      res.json(project);
    } catch (error) {
      next(error);
    }
  }

  async addTeamMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const locale = getRequestLocale(req);
      const body = req.body || {};

      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      if (isForbiddenAssignmentRole(body.role, body.displayRole, 'project')) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const teamMember = await this.projectService.addTeamMember(
        id,
        req.body,
        userId,
        userEmail,
        locale
      );

      res.status(201).json(teamMember);
    } catch (error) {
      console.error('addTeamMember error:', error);
      next(error);
    }
  }

  async deleteTeamMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, memberId } = req.params;
      const existingProject = await this.projectService.getById(id);
      if (!existingProject) { res.status(404).json({ error: 'PROJECT_NOT_FOUND', message: 'Project not found' }); return; }
      if (!permissionService.canEditProject(permissionService.getUserFromRequest(req), existingProject)) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Only the primary role or a user with edit access can remove team members' }); return;
      }
      const project = await this.projectService.deleteTeamMember(id, memberId);

      if (!project) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      res.json(project);
    } catch (error) {
      console.error('deleteTeamMember error:', error);
      next(error);
    }
  }

  async addDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const file = req.file as Express.Multer.File | undefined;
      const userId = req.user?.userId;
      if (file) {
        const fileUrl = `/uploads/projects/${id}/documents/${file.filename}`;
        const body = req.body || {};
        const title = body.title || file.originalname || 'Untitled';
        const visibility = body.visibility || 'public';
        const uploadedBy = body.uploadedBy || userId || 'User';
        const description = body.description || null;
        const result = await this.db.query(
          `INSERT INTO documents (file_url, title, visibility, viewers, uploaded_by, project_id, activity_id, resource_id, file_name, mime_type, file_size, description, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW()) RETURNING *`,
          [fileUrl, title, visibility, [], uploadedBy, id, null, null, file.originalname, file.mimetype, file.size, description]
        );
        res.status(201).json(result.rows[0]);
        return;
      }
      const body = {
        ...req.body,
        uploadedBy: req.user?.userId || 'User',
      };
      const docs = await this.projectService.addDocument(id, body);
      res.status(201).json({ data: docs });
    } catch (error) {
      next(error);
    }
  }

  async removeDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, docId } = req.params;

      const docs = await this.projectService.removeDocument(id, docId);
      res.json({ data: docs });
    } catch (error) {
      console.error('removeDocument controller error:', error);
      next(error);
    }
  }

  async updateSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const schedule = await this.projectService.updateSchedule(id, req.body);
      res.json(schedule);
    } catch (error) {
      next(error);
    }
  }

  async addMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const milestone = await this.projectService.addMilestone(id, req.body);
      res.status(201).json(milestone);
    } catch (error) {
      next(error);
    }
  }

  async updateMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, mid } = req.params;
      const data = await this.projectService.updateMilestone(id, mid, req.body);
      res.json(data);
    } catch (error) {
      next(error);
    }
  }

  async deleteMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, mid } = req.params;
      const schedule = await this.projectService.deleteMilestone(id, mid);
      res.json(schedule);
    } catch (error) {
      next(error);
    }
  }

  async addTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const task = await this.projectService.addTask(id, req.body);
      res.status(201).json(task);
    } catch (error) {
      next(error);
    }
  }

  async updateTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, tid } = req.params;
      const data = await this.projectService.updateTask(id, tid, req.body);

      res.json(data);
    } catch (error) {
      next(error);
    }
  }

  async deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, tid } = req.params;
      const schedule = await this.projectService.deleteTask(id, tid);
      res.json(schedule);
    } catch (error) {
      next(error);
    }
  }

  async updateACL(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user;

      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
      const isOwner = Array.isArray(project.team)
        ? project.team.some(
            (m) =>
              String(m.role || '').toLowerCase() === 'project owner' &&
              String(m.userId || '') === String(user?.userId || '')
          )
        : false;

      if (!isAdmin && !isOwner) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only project owner or admin can manage ACL'
        });
        return;
      }

      const acl = await this.projectService.updateACL(id, req.body);
      res.json({ data: acl });
    } catch (error) {
      next(error);
    }
  }

  async updateAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const body = req.body || {};

      if (isForbiddenAssignmentRole(body.role, body.displayRole, 'project')) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const assignment = await this.projectService.updateAssignment(id, body);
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
      const project = await this.db.query(
        'SELECT * FROM projects WHERE id = $1',
        [id]
      );

      if (!project.rows[0]) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const assignments: ActivityAssignment[] = project.rows[0].assignments || [];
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
        'UPDATE projects SET assignments = $1 WHERE id = $2',
        [JSON.stringify(updatedAssignments), id]
      );

      res.json({ success: true, status });
    } catch (error) {
      next(error);
    }
  }

  async addAlbumImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { filename, url } = req.body;

      if (!filename && !url) {
        res.status(400).json({
          error: 'MISSING_REQUIRED_FIELDS',
          message: 'filename or url is required'
        });
        return;
      }

      const imageUrl = url || filename;
      const imageAlbum = await this.projectService.addAlbumImage(id, imageUrl);

      res.json({ data: imageAlbum, message: 'Image added to album successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters: ProjectFilters = {
        visibility: 'public',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        project_domain: req.query.project_domain as string,
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const projects = await this.projectService.getFeed(filters);
      const count = await this.projectService.count(filters);
      const limit = filters.limit || 20;

      res.json({
        data: projects,
        pagination: {
          page: filters.page,
          limit,
          total: count,
          totalPages: Math.ceil(count / limit)
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getPopular(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20;
      const projects = await this.projectService.getPopular(limit);

      res.json({ data: projects });
    } catch (error) {
      next(error);
    }
  }

  async getByUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = req.params;
      const filters: ProjectFilters = {
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        project_domain: req.query.project_domain as string,
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const projects = await this.projectService.getByUser(userId, filters);
      const count = await this.projectService.count({ ...filters, creator_id: userId });
      const limit = filters.limit || 20;

      res.json({
        data: projects,
        pagination: {
          page: filters.page,
          limit,
          total: count,
          totalPages: Math.ceil(count / limit)
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getByDomain(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { domain } = req.params;
      const filters: ProjectFilters = {
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const projects = await this.projectService.getByDomain(domain, filters);
      const count = await this.projectService.count({ ...filters, project_domain: domain });
      const limit = filters.limit || 20;

      res.json({
        data: projects,
        pagination: {
          page: filters.page,
          limit,
          total: count,
          totalPages: Math.ceil(count / limit)
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getAccessible(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const filters: ProjectFilters = {
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        status: req.query.status as 'draft' | 'active' | 'completed' | 'archived',
        project_domain: req.query.project_domain as string,
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const projects = await this.projectService.getAccessibleByUser(userId, filters);
      const count = projects.length;
      const limit = filters.limit || 20;
      const page = filters.page || 1;

      const isLegacyPath = !req.path.startsWith('/api/v1');
      if (isLegacyPath) {
        res.json(projects);
      } else {
        res.json({
          data: projects.slice((page - 1) * limit, page * limit),
          pagination: {
            page,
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

  async transferOwnership(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { newOwnerUserId } = req.body;
      const currentUserId = req.user?.userId;
      const locale = getRequestLocale(req);

      if (!newOwnerUserId) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'newOwnerUserId is required'
        });
        return;
      }

      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const user = req.user;
      const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
      const team = Array.isArray(project.team) ? project.team : [];
      const currentOwner = team.find((m) => String(m.role || '').toLowerCase() === 'project owner');

      if (!currentOwner || !currentOwner.userId) {
        res.status(400).json({
          error: 'NO_OWNER',
          message: 'Project has no owner'
        });
        return;
      }

      if (!isAdmin && String(currentOwner.userId || '') !== String(currentUserId || '')) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only the current owner or an admin can transfer ownership'
        });
        return;
      }

      const updatedProject = await this.projectService.transferProjectOwnership(id, newOwnerUserId, currentOwner.userId, locale);
      res.json(updatedProject);
    } catch (error) {
      console.error('transferOwnership error:', error);
      next(error);
    }
  }

  async updateTeamMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, memberId } = req.params;
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const locale = getRequestLocale(req);
      const body = req.body || {};

      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Team member not found'
        });
        return;
      }

      const team = Array.isArray(project.team) ? project.team : [];
      const member = team.find((m) => String(m.id) === String(memberId));
      if (!member) {
        res.status(404).json({
          error: 'MEMBER_NOT_FOUND',
          message: 'Team member not found'
        });
        return;
      }

      const viewer = permissionService.getUserFromRequest(req);
      const canEdit = permissionService.canEditProject(viewer, project);
      const isSelf = String(member.userId || member.id || '') === String(userId || '');
      const hasRoleStartDate = Object.prototype.hasOwnProperty.call(body, 'roleStartDate');
      const hasRoleEndDate = Object.prototype.hasOwnProperty.call(body, 'roleEndDate');
      const hasDescription = Object.prototype.hasOwnProperty.call(body, 'description');
      const isSelfDetailsOnly = isSelf && !body.role && !body.displayRole && !body.assignment && !body.masking && (hasRoleStartDate || hasRoleEndDate || hasDescription);
      if (!canEdit && !isSelfDetailsOnly) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update this team member'
        });
        return;
      }

      const updatePayload = canEdit ? body : {
        ...(hasDescription ? { description: body.description } : {}),
        ...(hasRoleStartDate ? { roleStartDate: body.roleStartDate } : {}),
        ...(hasRoleEndDate ? { roleEndDate: body.roleEndDate } : {}),
      };

      const normalizedRole = String(updatePayload.role || member.role || '').toLowerCase();
      const ownerRole = String('Project Owner').toLowerCase();

      if (String(member.role || '').toLowerCase() === ownerRole && normalizedRole !== ownerRole) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Project Owner role cannot be changed through updateTeamMember. Use transfer ownership instead.'
        });
        return;
      }

      if (normalizedRole === ownerRole && String(member.role || '').toLowerCase() !== ownerRole) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Project Owner role can only be assigned through transfer ownership.'
        });
        return;
      }

      if (isForbiddenRoleChange(
        updatePayload.role as string | undefined,
        updatePayload.displayRole as string | undefined,
        member.role,
        'project',
        member.displayRole
      )) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const updatedMember = await this.projectService.updateTeamMember(id, memberId, updatePayload, userId, userEmail, locale);

      if (!updatedMember) {
        res.status(404).json({
          error: 'MEMBER_NOT_FOUND',
          message: 'Team member not found'
        });
        return;
      }

      res.json({ data: updatedMember });
    } catch (error) {
      console.error('updateTeamMember error:', error);
      next(error);
    }
  }

  async updateTeamMemberMasking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, memberId } = req.params;
      const { masking } = req.body || {};
      const user = req.user;

      if (!user?.userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const member = (project.team || []).find((m) => String(m.id || m.userId || m.user?.id || '') === String(memberId));
      if (!member) {
        res.status(404).json({
          error: 'MEMBER_NOT_FOUND',
          message: 'Team member not found'
        });
        return;
      }

      const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
      const isOwner = Array.isArray(project.team)
        ? project.team.some(
            (m) =>
              String(m.role || '').toLowerCase() === 'project owner' &&
              String(m.userId || '') === String(user?.userId || '')
          )
        : false;

      const acl = project.acl || {};
      const editArr = Array.isArray(acl.edit) ? acl.edit : [];
      const userEmail = String(user?.email || '').toLowerCase();
      const canEdit = editArr.some((e: string) => String(e).toLowerCase() === userEmail);

      const isSelf = String(member.userId || '') === String(user?.userId || '');
      const canChangeMasking = isAdmin || isOwner || canEdit || isSelf;
      const isManager = isAdmin || isOwner || canEdit;

      if (!canChangeMasking) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update this member masking'
        });
        return;
      }

      if (!masking || !['public', 'private', 'rejected'].includes(masking)) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Valid masking value is required (public, private, rejected)'
        });
        return;
      }

      if (!isManager && isSelf && masking === 'rejected') {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only project managers can set rejected masking'
        });
        return;
      }

      const updatedMember = await this.projectService.updateTeamMemberMasking(id, memberId, masking);

      res.json({ data: updatedMember });
    } catch (error) {
      next(error);
    }
  }

  async getDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const documents = await this.projectService.getDocuments(id);
      res.json({ data: documents });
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

      const imageAlbum = await this.projectService.removeAlbumImage(id, imageUrl);
      res.json({ data: imageAlbum, message: 'Image removed from album successfully' });
    } catch (error) {
      next(error);
    }
  }

  async promoteToCover(req: Request, res: Response, next: NextFunction): Promise<void> {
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

      const project = await this.projectService.promoteToCover(id, imageUrl);

      if (!project) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      res.json(project);
    } catch (error) {
      next(error);
    }
  }

  async uploadCover(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const file = req.file as Express.Multer.File | undefined;

      if (!file) {
        res.status(400).json({
          error: 'NO_FILE',
          message: 'Cover image file is required'
        });
        return;
      }

      const coverUrl = `/uploads/projects/${id}/${file.filename}`;
      const project = await this.projectService.uploadCover(id, coverUrl, userId, {
        originalName: file.originalname,
        path: file.path,
        mimeType: file.mimetype,
        size: file.size,
      });

      if (!project) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      res.json({ file_url: coverUrl });
    } catch (error) {
      next(error);
    }
  }

  async uploadMedia(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const file = req.file as Express.Multer.File | undefined;

      if (!file) {
        res.status(400).json({
          error: 'NO_FILE',
          message: 'Media file is required'
        });
        return;
      }

      const mediaUrl = `/uploads/projects/${id}/${file.filename}`;
      try {
        await this.projectService.addAlbumImage(id, mediaUrl, userId, {
          originalName: file.originalname,
          path: file.path,
          mimeType: file.mimetype,
          size: file.size,
        });
      } catch (err) {
        console.error('Failed to register uploaded media:', err);
      }

      res.json({ file_url: mediaUrl });
    } catch (error) {
      next(error);
    }
  }

  async removeCoverImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const coverUrl = await this.projectService.removeCoverImage(id);

      res.json({ data: { cover_image_url: coverUrl }, message: 'Cover image removed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getACL(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const acl = await this.projectService.getACL(id);

      if (!acl) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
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
      const assignments = await this.projectService.getAssignments(id);
      res.json({ data: assignments });
    } catch (error) {
      next(error);
    }
  }

  async addLaborRow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const body = {
        ...req.body,
        projectId: req.params.id,
        createdBy: userId,
      };

      const laborRow = await this.projectService.addLaborRow(body);
      res.status(201).json(laborRow);
    } catch (error) {
      next(error);
    }
  }

  async getLaborRows(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const filters = {
        projectId: id,
        taskId: req.query.taskId as string,
        dateFrom: req.query.dateFrom as string,
        dateTo: req.query.dateTo as string,
        userId: req.query.userId as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 50) : 50
      };

      const laborRows = await this.projectService.getLaborRows(filters);
      res.json({ data: laborRows });
    } catch (error) {
      next(error);
    }
  }

  async updateLaborRow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { laborId } = req.params;
      const laborRow = await this.projectService.updateLaborRow(laborId, req.body);

      if (!laborRow) {
        res.status(404).json({
          error: 'LABOR_ROW_NOT_FOUND',
          message: 'Labor row not found'
        });
        return;
      }

      res.json(laborRow);
    } catch (error) {
      next(error);
    }
  }

  async deleteLaborRow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { laborId } = req.params;
      const deleted = await this.projectService.deleteLaborRow(laborId);

      if (!deleted) {
        res.status(404).json({
          error: 'LABOR_ROW_NOT_FOUND',
          message: 'Labor row not found'
        });
        return;
      }

      res.json({ message: 'Labor row deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async inviteMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { email, role } = req.body;
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const locale = getRequestLocale(req);

      if (!email || !role) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Email and role are required' });
        return;
      }

      if (isForbiddenAssignmentRole(role, undefined, 'project')) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const userResult = await this.db.query('SELECT id FROM users WHERE email = $1', [email]);
      const targetUserId = userResult.rows[0]?.id;

      const teamMember = await this.projectService.addTeamMember(id, {
        userId: targetUserId,
        name: email,
        role,
        assignment: { masking: 'private', targetUserId }
      }, userId, userEmail, locale);
      res.status(201).json(teamMember);
    } catch (error) {
      next(error);
    }
  }

  async acceptInvite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { inviteToken: _inviteToken } = req.params;
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      res.json({ success: true, message: 'Invite accepted' });
    } catch (error) {
      next(error);
    }
  }

  async getSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND', message: 'Project not found' });
        return;
      }
      res.json({ data: project.settings || {} });
    } catch (error) {
      next(error);
    }
  }

  async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const settings = req.body || {};
      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND', message: 'Project not found' });
        return;
      }
      const updated = await this.projectService.update(id, { settings });
      res.json({ data: updated?.settings || settings });
    } catch (error) {
      next(error);
    }
  }

  async getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = req.query as unknown as ProjectFilters;
      const projects = await this.projectService.getAll(filters);
      const count = await this.projectService.count(filters);
      res.json({
        total: count,
        data: projects
      });
    } catch (error) {
      next(error);
    }
  }

  async searchProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const filters = req.query as unknown as ProjectFilters;
      const projects = await this.projectService.getAll({ ...filters, search: query });
      res.json({ data: projects });
    } catch (error) {
      next(error);
    }
  }

  async duplicateProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND', message: 'Project not found' });
        return;
      }
      const { projectname, ...rest } = project;
      const newProject = await this.projectService.create(
        { ...rest, projectname: `${projectname} (Copy)` },
        req.user?.userId || '',
        getRequestLocale(req)
      );
      res.status(201).json(newProject);
    } catch (error) {
      next(error);
    }
  }

  async archiveProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND', message: 'Project not found' });
        return;
      }
      const updated = await this.projectService.update(id, { status: 'archived' });
      res.json(updated);
    } catch (error) {
      next(error);
    }
  }

  async unarchiveProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND', message: 'Project not found' });
        return;
      }
      const updated = await this.projectService.update(id, { status: 'active' });
      res.json(updated);
    } catch (error) {
      next(error);
    }
  }

  async leaveProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      const project = await this.projectService.getById(id);
      if (!project) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND', message: 'Project not found' });
        return;
      }
      if (!project.team || !Array.isArray(project.team)) {
        res.json({ success: true, message: 'Left project successfully' });
        return;
      }
      const updatedTeam = project.team.filter((m) => String(m.userId) !== String(userId));
      await this.projectService.update(id, { team: updatedTeam });
      res.json({ success: true, message: 'Left project successfully' });
    } catch (error) {
      next(error);
    }
  }

  async incrementViews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user;
      const userId = user?.userId;
      const userEmail = user?.email || null;

      if (!userId) {
        res.json({ success: true, views: null, message: 'Guests cannot increment views' });
        return;
      }

      const existingView = await this.db.query(
        'SELECT id FROM views WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3',
        ['project', id, userId]
      );

      if (existingView.rows.length > 0) {
        const countResult = await this.db.query(
          'SELECT views FROM projects WHERE id = $1 AND deleted_at IS NULL',
          [id]
        );
        const currentViews = countResult.rows[0]?.views ?? 0;
        res.json({ success: true, views: currentViews, message: 'Already viewed' });
        return;
      }

      await this.db.query(
        'INSERT INTO views (entity_type, entity_id, user_id, user_email) VALUES ($1, $2, $3, $4)',
        ['project', id, userId, userEmail]
      );

      const result = await this.db.query(
        'UPDATE projects SET views = COALESCE(views, 0) + 1 WHERE id = $1 AND deleted_at IS NULL RETURNING views',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      res.json({ success: true, views: result.rows[0].views });
    } catch (error) {
      next(error);
    }
  }
}

export default new ProjectController();
