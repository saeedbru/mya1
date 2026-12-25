import { Request, Response, NextFunction } from 'express';
import ActivityService from '../services/activity.service';
import { isForbiddenAssignmentRole, isForbiddenRoleChange } from '@a1/role-rules';
import SmartPostService from '../services/smart-post.service';
import { getDatabase } from '@shared/database/connection';
import { InteractionService } from '../services/interaction.service';
import { Activity, CreateActivityData, UpdateActivityData, ActivityFilters, ActivityAssignment } from '../types/activity.types';
import assignmentService from '@shared/services/assignment.service';
import { sendEmail } from '../services/email.service';
import { getRequestLocale } from '@shared/middleware/locale.middleware';
import inboxService, { isSmsEnabledForUser, getRecipientLocale } from '@shared/services/inbox.service';
import { sendSms } from '@shared/services/sms.service';
import permissionService from '@shared/services/permission.service';
import { getUserDisplayName } from '@shared/services/masking.service';
import { i18nService, Locale } from '@shared/i18n/i18n.service';
import { sendAssignmentNotifications } from '../services/assignment-notification.service';

class ActivityController {
  private activityService: ActivityService;
  private smartPostService: SmartPostService;
  private db;

  constructor() {
    this.db = getDatabase();
    this.activityService = new ActivityService(this.db, new InteractionService(this.db));
    this.smartPostService = new SmartPostService();
  }

  private async notifyActivityAssignment(
    activity: Activity,
    assignment: ActivityAssignment & { category?: string },
    assignedByUserId: string,
    assignedByEmail: string,
    locale: Locale
  ): Promise<void> {
    if (!assignment.targetUserId || assignment.targetUserId === assignedByUserId) return;

    let assignedByName = assignedByEmail || null;
    try {
      const actorResult = await this.db.query(
        'SELECT name, display_name, username, email FROM users WHERE id = $1',
        [assignedByUserId]
      );
      assignedByName = getUserDisplayName(actorResult.rows[0], assignedByName || '') || assignedByName;
    } catch (error) {
      console.error('Failed to load activity assignment actor name:', error);
    }

    const notificationType = assignment.category === 'team' ? 'teamAssignment' : 'activity';
    try {
      await inboxService.createAssignmentNotification(
        notificationType,
        activity.id,
        activity.title || i18nService.t('untitled', locale),
        assignment.targetUserId,
        assignment.targetEmail || '',
        assignedByUserId,
        assignedByEmail,
        assignedByName,
        assignment.displayRole || assignment.role,
        locale
      );
    } catch (error) {
      console.error('Failed to create activity assignment inbox entry:', error);
    }

    try {
      await sendAssignmentNotifications({
        entityType: 'activity',
        entityId: activity.id,
        entityName: activity.title || i18nService.t('untitled', locale),
        targetUserId: assignment.targetUserId,
        assignedByUserId,
        assignedByEmail,
        role: assignment.displayRole || assignment.role,
        locale,
      });
    } catch (error) {
      console.error('Failed to send activity assignment notifications:', error);
    }
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const currentUserId = req.user?.userId;

      const filters: ActivityFilters = {
        projectID: req.query.projectID as string || req.query.project_id as string,
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        search: req.query.search as string,
        creator_id: req.query.creator_id as string,
        parent_activity_id: req.query.parent_activity_id as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20,
        editableOnly: req.query.editableOnly === 'true',
      };

      if (req.query.participated_user_id) {
        filters.participated_user_id = req.query.participated_user_id as string;
      }

      const activities = await this.activityService.getAll(filters, currentUserId);
      const count = await this.activityService.count(filters, currentUserId);
      const limit = filters.limit || 20;

      // Check if legacy path (without /api/v1 prefix) - return array directly for compatibility
      const isLegacyPath = !req.path.startsWith('/api/v1');

      if (isLegacyPath) {
        res.json(activities);
      } else {
        res.json({
          data: activities,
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
      const activity = await this.activityService.getById(id);

      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }
      const viewer = permissionService.getUserFromRequest(req);
      if (Array.isArray(activity.assignments)) {
        activity.assignments = activity.assignments.filter((a) =>
          permissionService.canViewRole({
            ...a,
            targetUserId: a.targetUserId || a.userId || a.user?.id,
            masking: a.assignment?.masking || a.masking || a.status || 'private',
          }, viewer, activity)
        );
      }
      res.json(activity);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const userEmail = req.user?.email;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const data = req.body as CreateActivityData & { project_id?: string };
      // Handle field name mapping for compatibility
      if (data.project_id && !data.projectID) {
        data.projectID = data.project_id;
      }
      
      const activity = await this.activityService.create(data, userId as string, userEmail as string);

      const coordinatorAssignment = data.assignments?.find(
        (assignment) => String(assignment.role || '').toLowerCase() === 'coordinator'
      );
      const assignedCoordinatorId = String(
        data.coordinator_id
        || coordinatorAssignment?.targetUserId
        || coordinatorAssignment?.assignment?.targetUserId
        || ''
      );
      const assignedCoordinator: (ActivityAssignment & { category?: string }) | undefined = assignedCoordinatorId
        ? data.assignments?.find((assignment) => String(assignment.targetUserId || assignment.assignment?.targetUserId || '') === assignedCoordinatorId)
          || {
            role: 'coordinator',
            targetUserId: assignedCoordinatorId,
            category: 'team',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
        : undefined;
      if (assignedCoordinator && String(assignedCoordinator.targetUserId || '') !== userId) {
        await this.notifyActivityAssignment(activity, assignedCoordinator, userId, userEmail || '', getRequestLocale(req));
      }

      res.status(201).json(activity);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data: UpdateActivityData = req.body;

      const activity = await this.activityService.update(id, data);

      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      res.json(activity);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user;

      const activity = await this.activityService.getById(id);
      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      if (!permissionService.canDeleteActivity(user, activity)) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to delete this activity'
        });
        return;
      }

      const deleted = await this.activityService.delete(id);

      if (!deleted) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      res.json({ message: 'Activity deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getByProjectId(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { projectId } = req.params;
      const activities = await this.activityService.getByProjectId(projectId);

      res.json(activities);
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

      const activity = await this.activityService.updateVisibility(id, visibility);

      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      res.json(activity);
    } catch (error) {
      next(error);
    }
  }

   async addDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
     try {
       const { id } = req.params;
       const file = req.file as Express.Multer.File | undefined;
       if (file) {
         const fileUrl = `/uploads/activities/${id}/documents/${file.filename}`;
         const title = req.body?.title || file.originalname || 'Untitled';
         const description = req.body?.description || null;
         const visibility = req.body?.visibility || 'public';
         const docs = await this.activityService.addDocument(id, {
           file: fileUrl,
           title,
           description,
           visibility,
           mime_type: file.mimetype,
           file_size: file.size,
           file_name: file.originalname,
           uploadedBy: req.user?.userId || 'User'
         });
         res.status(201).json({ data: docs });
         return;
       }
       const body = {
         ...req.body,
         uploadedBy: req.user?.userId || 'User',
       };
       const docs = await this.activityService.addDocument(id, body);
       res.status(201).json({ data: docs });
     } catch (error) {
       next(error);
     }
   }

  async removeDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, docId } = req.params;
      const docs = await this.activityService.removeDocument(id, docId);
      res.json({ data: docs });
    } catch (error) {
      next(error);
    }
  }

  async updateSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const schedule = await this.activityService.updateSchedule(id, req.body);
      res.json(schedule);
    } catch (error) {
      next(error);
    }
  }

  async addMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const milestone = await this.activityService.addMilestone(id, req.body);
      res.status(201).json(milestone);
    } catch (error) {
      next(error);
    }
  }

  async updateMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, mid } = req.params;
      const data = await this.activityService.updateMilestone(id, mid, req.body);
      res.json(data);
    } catch (error) {
      next(error);
    }
  }

  async deleteMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, mid } = req.params;
      const schedule = await this.activityService.deleteMilestone(id, mid);
      res.json(schedule);
    } catch (error) {
      next(error);
    }
  }

  async addTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const task = await this.activityService.addTask(id, req.body);
      res.status(201).json(task);
    } catch (error) {
      next(error);
    }
  }

  async updateTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, tid } = req.params;
      const data = await this.activityService.updateTask(id, tid, req.body);

      // Send SMS if assignees changed
      if (req.body.assignees && Array.isArray(req.body.assignees) && req.body.assignees.length > 0) {
        try {
          const activity = await this.activityService.getById(id);
          for (const assigneeId of req.body.assignees) {
            const userResult = await this.db.query('SELECT phone FROM users WHERE id = $1', [assigneeId]);
            const phone = userResult.rows[0]?.phone;
            if (phone && (await isSmsEnabledForUser(assigneeId, 'activity'))) {
              const assignedTask = activity?.schedule?.tasks?.find((task) => String(task.id) === String(tid));
              const taskName = assignedTask?.name || req.body.title || req.body.name || 'یک وظیفه';
              const recipientLocale = await getRecipientLocale(assigneeId, getRequestLocale(req));
              const appUrl = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'https://a1platform.com').replace(/\/$/, '');
              const smsText = i18nService.t('notification.task_assignment_sms', recipientLocale, {
                taskName,
                activityName: activity?.title || i18nService.t('untitled', recipientLocale),
                url: `${appUrl}/activities/${id}`,
              });
              try {
                await sendSms(phone, smsText, { templateKey: 'activity_task_assignment_sms', locale: recipientLocale });
                console.log(`[sms/shared] Sent to ${phone}`);
              } catch (sendError) {
                console.error('[sms] Failed to send SMS:', sendError);
              }
            }
          }
        } catch (smsError) {
          console.error('[sms] Failed to send SMS:', smsError);
        }
      }

      // Send email if assignees changed
      if (req.body.assignees && Array.isArray(req.body.assignees) && req.body.assignees.length > 0) {
        try {
          const activity = await this.activityService.getById(id);
          for (const assigneeId of req.body.assignees) {
            const userResult = await this.db.query('SELECT email FROM users WHERE id = $1', [assigneeId]);
            const email = userResult.rows[0]?.email;
            if (email) {
              const assignedTask = activity?.schedule?.tasks?.find((task) => String(task.id) === String(tid));
              const taskName = assignedTask?.name || req.body.title || req.body.name || 'یک وظیفه';
              const recipientLocale = await getRecipientLocale(assigneeId, getRequestLocale(req));
              const emailSubject = recipientLocale === 'fa' ? 'وظیفه جدید ارجاع شد' : 'New task assigned';
              const emailHtml = recipientLocale === 'fa' ? `<p>وظیفه "<b>${taskName}</b>" در فعالیت <b>${activity?.title || 'بدون عنوان'}</b> ارجاع شد.</p>` : `<p>Task "<b>${taskName}</b>" assigned in activity <b>${activity?.title || 'untitled'}</b>.</p>`;
              await sendEmail(email, emailSubject, emailHtml, recipientLocale).catch(console.error);
            }
          }
        } catch (emailError) {
          console.error('[email] Failed to send email:', emailError);
        }
      }

      res.json(data);
    } catch (error) {
      next(error);
    }
  }

  async deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, tid } = req.params;
      const schedule = await this.activityService.deleteTask(id, tid);
      res.json(schedule);
    } catch (error) {
      next(error);
    }
  }

  async updateACL(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user;

      const activity = await this.activityService.getById(id);
      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
      const isCreator = String(activity.creator_id || '') === String(user?.userId || '');

      if (!isAdmin && !isCreator) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only activity creator or admin can manage ACL'
        });
        return;
      }

      const acl = await this.activityService.updateACL(id, req.body);
      res.json({ data: acl });
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!['draft', 'active', 'completed', 'archived'].includes(status)) {
        res.status(400).json({
          error: 'INVALID_STATUS',
          message: 'Invalid status'
        });
        return;
      }

      const activity = await this.activityService.update(id, { status });

      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      res.json(activity);
    } catch (error) {
      next(error);
    }
  }

  async updateAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const body = req.body || {};

      const activity = await this.activityService.getById(id);
      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      const currentAssignment = Array.isArray(activity.assignments)
        ? activity.assignments.find((a) => String(a.targetUserId) === String(body.targetUserId ?? ''))
        : undefined;
      const actorId = req.user?.userId;
      const viewer = permissionService.getUserFromRequest(req);
      const canEdit = permissionService.canEditActivity(viewer, activity);
      const isSelf = !!actorId && !!body.targetUserId && String(body.targetUserId) === String(actorId);
      const hasRoleStartDate = Object.prototype.hasOwnProperty.call(body, 'roleStartDate');
      const hasRoleEndDate = Object.prototype.hasOwnProperty.call(body, 'roleEndDate');
      const hasDescription = Object.prototype.hasOwnProperty.call(body, 'description');
      const isSelfDetailsOnly = isSelf && !body.role && !body.displayRole && !body.status && !body.masking && !body.assignment && (hasRoleStartDate || hasRoleEndDate || hasDescription);
      if (!canEdit && !isSelfDetailsOnly) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You do not have permission to update this assignment'
        });
        return;
      }

      const updatePayload = canEdit ? { ...body } : {
        targetUserId: body.targetUserId,
        ...(hasDescription ? { description: body.description } : {}),
        ...(hasRoleStartDate ? { roleStartDate: body.roleStartDate } : {}),
        ...(hasRoleEndDate ? { roleEndDate: body.roleEndDate } : {}),
      };

      const newRole = String(updatePayload.displayRole || updatePayload.role || '').trim().toLowerCase();
      const currentRole = String(currentAssignment?.displayRole || currentAssignment?.role || '').trim().toLowerCase();
      const roleChanged = Boolean(currentAssignment && newRole && newRole !== currentRole);

      if (isForbiddenRoleChange(
        updatePayload.role as string | undefined,
        updatePayload.displayRole as string | undefined,
        currentAssignment?.role || currentAssignment?.displayRole,
        'activity',
        currentAssignment?.displayRole
      )) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const updateData = { ...updatePayload };
      if (roleChanged && actorId && String(body.targetUserId) !== String(actorId)) {
        updateData.assignment = {
          ...currentAssignment?.assignment,
          ...(body.assignment || {}),
          masking: body.assignment?.masking || 'private',
        };
      }
      const assignment = await this.activityService.updateAssignment(id, updateData);
      const updatedAssignment = assignment.find((item) => String(item.targetUserId) === String(body.targetUserId));
      if (roleChanged && actorId && updatedAssignment) {
        await this.notifyActivityAssignment(activity, updatedAssignment, actorId, req.user?.email || '', getRequestLocale(req));
      }
      res.json({ data: assignment });
    } catch (error) {
      next(error);
    }
  }

  async addAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const locale = getRequestLocale(req);
      const body = req.body || {};

      const activity = await this.activityService.getById(id);
      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      if (isForbiddenAssignmentRole(body.role, body.displayRole, 'activity')) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const canEdit = permissionService.canEditActivity(permissionService.getUserFromRequest(req), activity);
      const isSelfAssign = Boolean(userId) && String(body.targetUserId || '') === String(userId || '');
      if (!canEdit && !isSelfAssign) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only the primary role or a user with edit access can add assignments'
        });
        return;
      }

      const normalizedRole = String(body.role || '').toLowerCase();
      if (normalizedRole === 'coordinator') {
        const assignments = Array.isArray(activity.assignments) ? activity.assignments : [];
        const existingCoordinator = assignments.find((a) => String(a.role || '').toLowerCase() === 'coordinator');
        if (existingCoordinator && String(existingCoordinator.targetUserId || '') !== String(body.targetUserId || '')) {
          res.status(403).json({
            error: 'FORBIDDEN',
            message: 'Activity already has a coordinator. Use transfer to change coordinator.'
          });
          return;
        }
      }

      const assignment = await this.activityService.addAssignment(id, {
        ...body,
        assigned_by_user_id: userId,
        assigned_by_name: userEmail,
        masking: body.assignment?.masking
          || body.masking
          || (String(body.targetUserId || '') === String(userId || '') ? 'public' : 'private'),
        category: body.category || 'team'
      });

      if (userId) {
        await this.notifyActivityAssignment(activity, assignment, userId, userEmail || '', locale);
      }

      res.status(201).json(assignment);
    } catch (error) {
      next(error);
    }
  }

  async updateAssignmentMasking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { assignmentId, masking, userId } = req.body;
      const requester = permissionService.getUserFromRequest(req);
      const requesterId = requester?.userId;

      if (!requesterId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      if (!masking || !['public', 'private', 'rejected'].includes(String(masking))) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Valid masking value is required (public, private, rejected)' });
        return;
      }

      const activity = await this.activityService.getById(id);
      if (!activity) {
        res.status(404).json({ error: 'ACTIVITY_NOT_FOUND', message: 'Activity not found' });
        return;
      }

      const assignments = Array.isArray(activity.assignments) ? activity.assignments : [];
      const assignment = assignments.find((a: any) =>
        (assignmentId && String(a?.id || '') === String(assignmentId)) ||
        (userId && String(a?.targetUserId || '') === String(userId))
      );
      if (!assignment) {
        res.status(404).json({ error: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found' });
        return;
      }

      const isManager = permissionService.canEditActivity(requester, activity) || String(requester?.role || '').toLowerCase() === 'admin';
      const targetUserId = assignment?.targetUserId || assignment?.assignment?.targetUserId || userId;
      const isSelf = String(targetUserId || '') === String(requesterId);
      if (!isManager && !isSelf) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'You do not have permission to update this member masking' });
        return;
      }
      if (!isManager && isSelf && String(masking).toLowerCase() === 'rejected') {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Only activity managers can set rejected masking' });
        return;
      }

      const result = await this.activityService.updateAssignmentMasking(id, assignmentId, masking, targetUserId || userId);
      res.json(result);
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
      const activity = await this.db.query(
        'SELECT * FROM activities WHERE id = $1',
        [id]
      );

      if (!activity.rows[0]) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      const assignments: ActivityAssignment[] = activity.rows[0].assignments || [];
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
        'UPDATE activities SET assignments = $1 WHERE id = $2',
        [JSON.stringify(updatedAssignments), id]
      );

      res.json({ success: true, status });
    } catch (error) {
      next(error);
    }
  }

  async removeAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, assigneeId } = req.params;
      const userId = req.user?.userId;
      const activity = await this.activityService.getById(id);
      if (!activity) { res.status(404).json({ error: 'ACTIVITY_NOT_FOUND', message: 'Activity not found' }); return; }
      if (!permissionService.canEditActivity(permissionService.getUserFromRequest(req), activity) && String(assigneeId) !== String(userId || '')) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Only the primary role or a user with edit access can remove assignments' }); return;
      }
      const result = await this.activityService.removeAssignment(id, assigneeId);
      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }

  async updateAssignee(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, assigneeId } = req.params;
      const activity = await this.activityService.getById(id);
      if (!activity || !Array.isArray(activity.assignments)) {
        res.status(404).json({ error: 'ACTIVITY_NOT_FOUND', message: 'Activity not found' });
        return;
      }
      const currentAssignment = activity.assignments.find((a) => String(a.targetUserId) === String(assigneeId));
      const body = req.body || {};
      const newRole = String(body.displayRole || body.role || '').trim().toLowerCase();
      const currentRole = String(currentAssignment?.displayRole || currentAssignment?.role || '').trim().toLowerCase();
      const roleChanged = Boolean(currentAssignment && newRole && newRole !== currentRole);

      if (isForbiddenRoleChange(
        body.role as string | undefined,
        body.displayRole as string | undefined,
        currentAssignment?.role || currentAssignment?.displayRole,
        'activity',
        currentAssignment?.displayRole
      )) {
        res.status(403).json({
          error: 'ROLE_NOT_ALLOWED',
          message: 'This role is not allowed for this entity'
        });
        return;
      }

      const actorId = req.user?.userId;
      const canEdit = permissionService.canEditActivity(permissionService.getUserFromRequest(req), activity);
      const isSelf = Boolean(actorId) && String(assigneeId) === String(actorId);
      if (!canEdit && !isSelf) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Only the primary role or a user with edit access can update assignments' });
        return;
      }
      const assignmentUpdate: Partial<ActivityAssignment> & { targetUserId: string } = {
        ...body,
        targetUserId: assigneeId,
      };
      if (roleChanged && actorId && String(assigneeId) !== String(actorId)) {
        assignmentUpdate.assignment = {
          ...currentAssignment?.assignment,
          ...(body.assignment || {}),
          masking: body.assignment?.masking || 'private',
        };
      }
      const updatedAssignments = await this.activityService.updateAssignment(id, assignmentUpdate);
      const updatedAssignment = updatedAssignments.find((a) => String(a.targetUserId) === String(assigneeId));
      if (roleChanged && actorId && updatedAssignment) {
        await this.notifyActivityAssignment(activity, updatedAssignment, actorId, req.user?.email || '', getRequestLocale(req));
      }
      res.json({ data: updatedAssignment });
    } catch (error) {
      next(error);
    }
  }

  async getSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const activity = await this.activityService.getById(id);
      
      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      res.json(activity.schedule || {});
    } catch (error) {
      next(error);
    }
  }

  async getFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters: ActivityFilters = {
        visibility: 'public',
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const activities = await this.activityService.getFeed(filters);
      const count = await this.activityService.count(filters);
      const limit = filters.limit || 20;

      res.json({
        data: activities,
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
      const activities = await this.activityService.getPopular(limit);
      res.json({ data: activities });
    } catch (error) {
      next(error);
    }
  }

  async getByUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = req.params;
      const filters: ActivityFilters = {
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const activities = await this.activityService.getByUser(userId, filters);
      const count = await this.activityService.count({ ...filters, creator_id: userId });
      const limit = filters.limit || 20;

      res.json({
        data: activities,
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
      const filters: ActivityFilters = {
        visibility: req.query.visibility as 'public' | 'private' | 'hidden',
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const activities = await this.activityService.getByDomain(domain, filters);
      const limit = filters.limit || 20;

      res.json({
        data: activities,
        pagination: {
          page: filters.page,
          limit,
          total: activities.length,
          totalPages: 1
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const documents = await this.activityService.getDocuments(id);
      res.json({ data: documents });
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
      const imageAlbum = await this.activityService.addAlbumImage(id, imageUrl);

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

      const imageAlbum = await this.activityService.removeAlbumImage(id, imageUrl);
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

      const activity = await this.activityService.promoteToCover(id, imageUrl);

      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      res.json(activity);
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

      const coverUrl = `/uploads/activities/${id}/${file.filename}`;
      const activity = await this.activityService.uploadCover(id, coverUrl, userId, {
        path: file.path,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      }, true);

      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      res.json(activity);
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

      const mediaUrl = `/uploads/activities/${id}/${file.filename}`;
      await this.activityService.saveActivityMedia(id, mediaUrl, userId, {
        path: file.path,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      });

      const activity = await this.activityService.getById(id);
      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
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

      const coverUrl = await this.activityService.removeCoverImage(id);

      res.json({ data: { cover_image_url: coverUrl }, message: 'Cover image removed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getACL(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const acl = await this.activityService.getACL(id);
      res.json({ data: acl });
    } catch (error) {
      next(error);
    }
  }

  async getAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const assignments = await this.activityService.getAssignments(id);
      res.json({ data: assignments });
    } catch (error) {
      next(error);
    }
  }

  async getComments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const comments = await this.activityService.getComments(id);
      res.json({ data: comments });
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
        ['activity', id, userId]
      );

      if (existingView.rows.length > 0) {
        const countResult = await this.db.query(
          'SELECT views FROM activities WHERE id = $1 AND deleted_at IS NULL',
          [id]
        );
        const currentViews = countResult.rows[0]?.views ?? 0;
        res.json({ success: true, views: currentViews, message: 'Already viewed' });
        return;
      }

      await this.db.query(
        'INSERT INTO views (entity_type, entity_id, user_id, user_email) VALUES ($1, $2, $3, $4)',
        ['activity', id, userId, userEmail]
      );

      const result = await this.db.query(
        'UPDATE activities SET views = COALESCE(views, 0) + 1 WHERE id = $1 AND deleted_at IS NULL RETURNING views',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      res.json({ success: true, views: result.rows[0].views });
    } catch (error) {
      next(error);
    }
  }

  async addLaborRow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      const userEmail = req.user?.email || 'User';

      const laborRow = await this.activityService.addLaborRow(id, {
        ...req.body,
        user_id: req.body.user_id || userId,
        user_name: req.body.user_name || userEmail
      });

      res.status(201).json(laborRow);
    } catch (error) {
      next(error);
    }
  }

  async getLaborRows(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const laborRows = await this.activityService.getLaborRows(id);
      res.json({ data: laborRows });
    } catch (error) {
      next(error);
    }
  }

  async updateLaborRow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { rowId } = req.params;
      const laborRow = await this.activityService.updateLaborRow(rowId, req.body);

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
      const { rowId } = req.params;
      const deleted = await this.activityService.deleteLaborRow(rowId);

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

  async updateScheduleFull(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const {
        plannedStartDate,
        plannedFinishDate,
        percentComplete,
        spi,
        sv,
        current,
        baseline,
        actuals,
        activityDateMap,
        activityMilestoneMap,
        baselineVersion
      } = req.body;

      const activity = await this.activityService.getById(id);
      
      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      const currentSchedule = activity.schedule || {};
      const updatedSchedule = {
        ...currentSchedule,
        plannedStartDate: plannedStartDate !== undefined ? plannedStartDate : currentSchedule.plannedStartDate,
        plannedFinishDate: plannedFinishDate !== undefined ? plannedFinishDate : currentSchedule.plannedFinishDate,
        percentComplete: percentComplete !== undefined ? Number(percentComplete) : currentSchedule.percentComplete,
        spi: spi !== undefined ? (spi === null ? null : Number(spi)) : currentSchedule.spi,
        sv: sv !== undefined ? (sv === null ? null : Number(sv)) : currentSchedule.sv,
        current: current !== undefined ? current : currentSchedule.current,
        baseline: baseline !== undefined ? baseline : currentSchedule.baseline,
        actuals: actuals !== undefined ? actuals : currentSchedule.actuals,
        activityDateMap: activityDateMap !== undefined ? activityDateMap : currentSchedule.activityDateMap,
        activityMilestoneMap: activityMilestoneMap !== undefined ? activityMilestoneMap : currentSchedule.activityMilestoneMap,
        baselineVersion: baselineVersion !== undefined ? baselineVersion : currentSchedule.baselineVersion,
        lastUpdatedAt: new Date().toISOString()
      };

      const schedule = await this.activityService.updateSchedule(id, updatedSchedule);
      res.json({ success: true, schedule });
    } catch (error) {
      next(error);
    }
  }

  async getAssignees(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const assignments = await this.activityService.getAssignments(id);
      res.json({ data: assignments });
    } catch (error) {
      next(error);
    }
  }

  async getAttachments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const documents = await this.activityService.getDocuments(id);
      res.json({ data: documents });
    } catch (error) {
      next(error);
    }
  }

  async addAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const body = {
        ...req.body,
        uploadedBy: req.user?.username || 'User',
      };
      const docs = await this.activityService.addDocument(id, body);
      res.json({ data: docs });
    } catch (error) {
      next(error);
    }
  }

  async removeAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, attachmentId } = req.params;
      const docs = await this.activityService.removeDocument(id, attachmentId);
      res.json({ data: docs });
    } catch (error) {
      next(error);
    }
  }

  async getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = req.query as unknown as ActivityFilters;
      const activities = await this.activityService.getAll(filters);
      const count = await this.activityService.count(filters);
      res.json({
        total: count,
        data: activities
      });
    } catch (error) {
      next(error);
    }
  }

  async searchActivities(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const filters = req.query as unknown as ActivityFilters;
      const activities = await this.activityService.getAll({ ...filters, search: query });
      res.json({ data: activities });
    } catch (error) {
      next(error);
    }
  }

  async duplicateActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const activity = await this.activityService.getById(id);
      if (!activity) {
        res.status(404).json({ error: 'ACTIVITY_NOT_FOUND', message: 'Activity not found' });
        return;
      }
      const { projectID, ...rest } = activity;
      const newActivity = await this.activityService.create(
        { ...rest, projectID },
        req.user?.userId || '',
        req.user?.email || ''
      );
      res.status(201).json(newActivity);
    } catch (error) {
      next(error);
    }
  }

  async logTime(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const body = req.body || {};
      const laborRow = await this.activityService.addLaborRow(id, {
        ...body,
        user_id: req.user?.userId,
        user_name: req.user?.email || 'User'
      });
      res.status(201).json(laborRow);
    } catch (error) {
      next(error);
    }
  }

  async getTimeLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const laborRows = await this.activityService.getLaborRows(id);
      res.json({ data: laborRows });
    } catch (error) {
      next(error);
    }
  }

  async transferCoordinator(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { newCoordinatorId } = req.body;
      const currentUserId = req.user?.userId;

      if (!newCoordinatorId) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'newCoordinatorId is required'
        });
        return;
      }

      const activity = await this.activityService.getById(id);
      if (!activity) {
        res.status(404).json({
          error: 'ACTIVITY_NOT_FOUND',
          message: 'Activity not found'
        });
        return;
      }

      const assignments = Array.isArray(activity.assignments) ? activity.assignments : [];
      const coordinator = assignments.find((a) => String(a.role || '').toLowerCase() === 'coordinator');

      if (!coordinator) {
        res.status(400).json({
          error: 'NO_COORDINATOR',
          message: 'Activity has no coordinator'
        });
        return;
      }

      const user = req.user;
      const isAdmin = String(user?.role || '').toLowerCase() === 'admin';

      if (!isAdmin && String(coordinator.targetUserId || '') !== String(currentUserId || '')) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only the current coordinator or an admin can transfer coordinator role'
        });
        return;
      }

      const updatedActivity = await this.activityService.transferActivityCoordinator(
        id,
        newCoordinatorId,
        coordinator.targetUserId || '',
        currentUserId || ''
      );
      if (!updatedActivity) {
        res.status(404).json({ error: 'ACTIVITY_NOT_FOUND', message: 'Activity not found' });
        return;
      }
      const newCoordinator = updatedActivity.assignments?.find(
        (assignment) => String(assignment.role || '').toLowerCase() === 'coordinator'
      );
      if (newCoordinator && currentUserId && String(newCoordinatorId) !== String(coordinator.targetUserId || '')) {
        await this.notifyActivityAssignment(
          updatedActivity,
          newCoordinator,
          currentUserId,
          req.user?.email || '',
          getRequestLocale(req)
        );
      }
      res.json(updatedActivity);
    } catch (error) {
      console.error('transferCoordinator error:', error);
      next(error);
    }
  }
}

export default new ActivityController();
