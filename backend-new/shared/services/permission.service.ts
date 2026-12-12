import { normalizeMaskingState, MASKING_STATES } from './masking.service';
import { getDatabase } from '../database/connection';

export const ENTITY_OWNER_ROLES = {
  project: 'Project Owner',
  activity: 'coordinator',
  resource: 'provider',
} as const;

class PermissionService {
  constructor() {
  }

  getEntityOwnerRole(entityType: 'project' | 'activity' | 'resource'): string {
    return ENTITY_OWNER_ROLES[entityType];
  }

  canTransferOwnership(user: any, entity: any, entityType: 'project' | 'activity' | 'resource'): boolean {
    if (this.isAdmin(user)) return true;
    switch (entityType) {
      case 'project':
        return this.isProjectOwner(user, entity);
      case 'activity':
        return this.isActivityCoordinator(user, entity);
      case 'resource':
        return this.isResourceProvider(user, entity);
      default:
        return false;
    }
  }

  enforceSingleOwner(assignments: any[], entityType: 'project' | 'activity' | 'resource'): any[] {
    const ownerRole = this.getEntityOwnerRole(entityType);
    const result = [...assignments];
    const ownerIndex = result.findIndex((item) => {
      const role = entityType === 'project' ? item.role : item.role;
      return String(role || '').toLowerCase() === String(ownerRole).toLowerCase();
    });
    if (ownerIndex > -1) {
      result.splice(ownerIndex, 1);
    }
    return result;
  }

  /**
   * Check if user is admin
   */
  isAdmin(user: any): boolean {
    const role = String(user?.role || '').toLowerCase();
    const type = String(user?.type || '').toLowerCase();
    return role === 'admin' || type === 'admin';
  }

  /**
   * Check if user is creator of entity
   */
  isCreator(user: any, entity: any): boolean {
    const userEmail = user?.email || null;
    const userId = user?.userId || user?.id || null;
    const creatorId = entity?.creator_id || entity?.creatorId || entity?.user_id || entity?.userId || null;
    const creatorEmail = entity?.creator_email || entity?.creatorEmail || entity?.user_email || entity?.email || null;

    return (
      (userEmail && creatorEmail && String(creatorEmail).toLowerCase() === String(userEmail).toLowerCase()) ||
      (userId && creatorId && String(creatorId) === String(userId))
    );
  }

  /**
   * Check if user is Project Owner by role in team
   */
  isProjectOwner(user: any, project: any): boolean {
    const userId = user?.userId || user?.id || null;
    const userEmail = user?.email || null;

    if (Array.isArray(project?.team)) {
      return project.team.some((member: any) => {
        const memberUserId = String(member.userId || member.id || '');
        const memberEmail = String(member.email || '').toLowerCase();
        const role = String(member.role || '').toLowerCase();
        const matchesUser = (userId && memberUserId === String(userId)) || (userEmail && memberEmail === String(userEmail).toLowerCase());
        return matchesUser && role === 'project owner';
      });
    }

    return false;
  }

  /**
   * Check if user is Activity Coordinator by role in assignments
   */
  isActivityCoordinator(user: any, activity: any): boolean {
    const userId = user?.userId || user?.id || null;
    const userEmail = user?.email || null;

    const coordinatorId = activity?.coordinator_id || activity?.coordinatorId || activity?.coordinator?.id;
    if (userId && coordinatorId && String(userId) === String(coordinatorId)) return true;

    const assignments = Array.isArray(activity?.assignments) ? activity.assignments : [];
    return assignments.some((assignment: any) => {
      const assignmentUserId = String(assignment.targetUserId || assignment.user_id || '');
      const assignmentEmail = String(assignment.targetEmail || assignment.user?.email || '').toLowerCase();
      const role = String(assignment.role || '').toLowerCase();
      const matchesUser = (userId && assignmentUserId === String(userId)) || (userEmail && assignmentEmail === String(userEmail).toLowerCase());
      return matchesUser && role === 'coordinator';
    });
  }

  /**
   * Check if user is Resource Provider by role in users/assignments
   */
  isResourceProvider(user: any, resource: any): boolean {
    const userId = user?.userId || user?.id || null;
    const userEmail = user?.email || null;

    const users = Array.isArray(resource?.users) ? resource.users : [];
    if (users.length > 0) {
      return users.some((u: any) => {
        const matchesUser = (userId && String(u.userId) === String(userId)) || (userEmail && String(u.email || '').toLowerCase() === String(userEmail).toLowerCase());
        return matchesUser && String(u.role || '').toLowerCase() === 'provider';
      });
    }

    if (Array.isArray(resource?.assignments)) {
      return resource.assignments.some((assignment: any) => {
        const matchesUser = (userId && String(assignment.targetUserId) === String(userId)) || (userEmail && String(assignment.targetEmail || '').toLowerCase() === String(userEmail).toLowerCase());
        return matchesUser && String(assignment.role || '').toLowerCase() === 'provider';
      });
    }

    return false;
  }

  /**
   * Check if user is owner of entity based on entity type
   * Project Owner for projects, Coordinator for activities, Provider for resources
   */
  isEntityOwner(user: any, entity: any): boolean {
    if (!entity || !user) return false;

    if (Array.isArray(entity?.team)) {
      return this.isProjectOwner(user, entity);
    }

    if (Array.isArray(entity?.assignments) || Array.isArray(entity?.users)) {
      if (this.isActivityCoordinator(user, entity)) return true;
      if (this.isResourceProvider(user, entity)) return true;
    }

    return false;
  }

  /**
   * Check if user has ACL permission
   */
  hasACLPermission(user: any, entity: any, permission: 'view' | 'edit' | 'delete'): boolean {
    const userId = user?.userId || user?.id || null;
    const userEmail = user?.email || null;
    const username = user?.username || null;

    const aclPermissions = entity?.acl?.[permission] || [];
    if (!Array.isArray(aclPermissions) || aclPermissions.length === 0) {
      return false;
    }

    const userTokens = [
      userId,
      userEmail,
      username
    ].filter(Boolean).map((t) => String(t).toLowerCase());

    return aclPermissions.some((perm: string) => 
      userTokens.some((token) => String(perm).toLowerCase() === token)
    );
  }

  /**
   * Check if user can view resource
   */
  canViewResource(user: any, resource: any): boolean {
    if (!resource) return false;

    if (resource?.visibility === 'public') {
      return true;
    }

    const isAdmin = this.isAdmin(user);
    const isOwner = this.isEntityOwner(user, resource);

    if (isAdmin || isOwner) return true;

    if (this.hasACLPermission(user, resource, 'view')) {
      return true;
    }

    // Check if user is in assignments
    {
      const userId = user?.userId || user?.id || null;
      const resourceAssignments = [
        ...(Array.isArray(resource?.assignments) ? resource.assignments : []),
        ...(Array.isArray(resource?.users) ? resource.users : []),
      ];
      const hasAssignment = resourceAssignments.some((assignment: any) => {
        const targetUserIdMatch = String(assignment.targetUserId) === String(userId);
        const memberIdMatch = String(assignment.userId || assignment.user_id || '') === String(userId);
        const masking = String(assignment.assignment?.masking || assignment.masking || '').toLowerCase();
        
        // User is assigned and assignment is not rejected
        return (targetUserIdMatch || memberIdMatch) && masking !== 'rejected';
      });
      
      if (hasAssignment) return true;
    }

    return false;
  }

  /**
   * Check if user can edit resource
   */
  canEditResource(user: any, resource: any): boolean {
    if (this.isAdmin(user)) {
      return true;
    }

    const isOwner = this.isEntityOwner(user, resource);

    if (isOwner) return true;

    if (this.hasACLPermission(user, resource, 'edit')) {
      return true;
    }

    if (Array.isArray(resource?.assignments)) {
      const userId = user?.userId || user?.id || null;
      
      const hasEditorAssignment = resource.assignments.some((assignment: any) => {
        const targetUserIdMatch = String(assignment.targetUserId) === String(userId);
        const masking = String(assignment.masking || '').toLowerCase();
        const assignmentRole = String(assignment.role || '').toLowerCase();
        
        return targetUserIdMatch && (assignmentRole === 'editor' || assignmentRole === 'provider') && masking !== 'rejected';
      });
      
      if (hasEditorAssignment) return true;
    }

    return false;
  }

  /**
   * Check if user can delete resource
   */
  canDeleteResource(user: any, resource: any): boolean {
    if (this.isAdmin(user)) {
      return true;
    }

    const isOwner = this.isEntityOwner(user, resource);

    if (isOwner) return true;

    if (this.hasACLPermission(user, resource, 'delete')) {
      return true;
    }

    return false;
  }

  /**
   * Check if user can manage resource users
   */
  canManageResourceUsers(user: any, resource: any): boolean {
    if (this.isAdmin(user)) {
      return true;
    }

    const isOwner = this.isEntityOwner(user, resource);

    if (isOwner) return true;

    return false;
  }

  /**
   * Apply masking to resource based on user permissions
   */
  applyResourceMasking(resource: any, user: any | null): any {
    if (!resource) return resource;

    const maskedResource = { ...resource };

    // If no user (public view), apply public masking
    if (!user) {
      if (resource.visibility !== 'public') {
        // For non-public resources, hide sensitive fields
        delete maskedResource.assignments;
        delete maskedResource.acl;
        delete maskedResource.assignment;
        // Keep basic info for public resources only
      }
      return maskedResource;
    }

    // For authenticated users, apply role-based masking
    const canEdit = this.canEditResource(user, resource);
    const canView = this.canViewResource(user, resource);

    if (!canView) {
      // User shouldn't see this resource at all
      return null;
    }

    if (!canEdit) {
      // View-only: hide sensitive fields
      delete maskedResource.assignments;
      delete maskedResource.acl;
      delete maskedResource.assignment;
    }

    return maskedResource;
  }

  /**
   * Check if user can view project
   */
  canViewProject(user: any, project: any): boolean {
    if (!project) return false;

    const userId = user?.userId || user?.id || null;
    void (user?.email || null);

    const isAdmin = this.isAdmin(user);
    const isOwner = this.isEntityOwner(user, project);

    if (isAdmin || isOwner) return true;

    if (project.visibility === 'public') return true;

    if (Array.isArray(project.team)) {
      const hasAccess = project.team.some((member: any) => {
        if (!member || typeof member !== 'object') return false;
        const memberUserId = String(member.userId || '');
        const masking = String(member.assignment?.masking || 'private').toLowerCase();
        const isMember = memberUserId === String(userId || '');
        return isMember && masking !== 'rejected';
      });
      if (hasAccess) return true;
    }

    if (this.hasACLPermission(user, project, 'view')) return true;

    return false;
  }

  /**
   * Check if viewer can view role assignment name based on masking rules
   */
  canViewRole(assignment: any, viewer: any, entity: any): boolean {
    const viewerUserId = viewer?.userId || viewer?.id || null;
    const viewerIsAdmin = this.isAdmin(viewer);
    const targetUserId = assignment?.targetUserId || null;
    const normalizedStatus = normalizeMaskingState(assignment?.masking || assignment?.status);
    const isTarget = targetUserId && viewerUserId === targetUserId;
    if (viewerIsAdmin) return true;
    const hasViewAccess = this.canViewProject(viewer, entity) || this.canViewActivity(viewer, entity) || this.canViewResource(viewer, entity);
    const rows = [...(Array.isArray(entity?.team) ? entity.team : []), ...(Array.isArray(entity?.assignments) ? entity.assignments : []), ...(Array.isArray(entity?.users) ? entity.users : [])];
    const hasEntityRole = rows.some((row: any) => {
      const rowId = row?.userId || row?.targetUserId || row?.assignment?.targetUserId || row?.user?.id;
      return rowId && String(rowId) === String(viewerUserId || '');
    });

    switch (normalizedStatus) {
      case MASKING_STATES.PUBLIC:
        return true;
      case MASKING_STATES.PRIVATE:
        const hasEditAccess = this.canEditProject(viewer, entity) || this.canEditActivity(viewer, entity) || this.canEditResource(viewer, entity);
        return Boolean(isTarget || (hasViewAccess && hasEntityRole) || hasEditAccess);
      case MASKING_STATES.REJECTED:
        return Boolean(isTarget || this.isEntityOwner(viewer, entity));
      default:
        return true;
    }
  }

  /**
   * Get user ID from request
   */
  getUserIdFromRequest(req: any): string | null {
    return req?.user?.userId || req?.user?.id || null;
  }

  /**
   * Get user email from request
   */
  getUserEmailFromRequest(req: any): string | null {
    return req?.user?.email || null;
  }

  /**
   * Get user from request
   */
  getUserFromRequest(req: any): any {
    return req?.user || null;
  }

  /**
   * Check if user can view a post based on visibility and linked entity permissions.
   * Automatic posts inherit permissions from the linked entity.
   * User-created posts give permissions to the creator.
   */
  async canViewPost(user: any, post: any): Promise<boolean> {
    if (!post) return false;

    const isAdmin = this.isAdmin(user);
    const postType = String(post.type || '').toLowerCase();
    const isUserPost = postType === 'user_post' || !post.entity_id;

    // User-created posts: creator can view
    if (isUserPost && this.isCreator(user, post)) return true;

    if (isAdmin) return true;

    if (post.visibility === 'public') {
      return true;
    }

    if (post.entity_id && post.entity_type) {
      const entity = await this.getEntityForPermissionCheck(post.entity_type, post.entity_id);
      if (!entity) return false;

      if (post.entity_type === 'project') return this.canViewProject(user, entity);
      if (post.entity_type === 'activity') return this.canViewActivity(user, entity);
      if (post.entity_type === 'resource') return this.canViewResource(user, entity);
    }

    return false;
  }

  /**
   * Check if user can view post history. Requires edit or delete permission on linked entity.
   * Automatic posts inherit permissions from the linked entity.
   * User-created posts give permissions to the creator.
   */
  async canViewPostHistory(user: any, post: any): Promise<boolean> {
    if (!post) return false;

    const isAdmin = this.isAdmin(user);
    const postType = String(post.type || '').toLowerCase();
    const isUserPost = postType === 'user_post' || !post.entity_id;

    // User-created posts: creator can view history
    if (isUserPost && this.isCreator(user, post)) return true;

    if (isAdmin) return true;

    if (post.entity_id && post.entity_type) {
      const entity = await this.getEntityForPermissionCheck(post.entity_type, post.entity_id);
      if (!entity) return false;

      if (post.entity_type === 'project') {
        return this.canEditProject(user, entity) || this.canDeleteProject(user, entity);
      }
      if (post.entity_type === 'activity') {
        return this.canEditActivity(user, entity) || this.canDeleteActivity(user, entity);
      }
      if (post.entity_type === 'resource') {
        return this.canEditResource(user, entity) || this.canDeleteResource(user, entity);
      }
    }

    return false;
  }

  /**
   * Check if user can edit a post.
   * User-created posts: only creator can edit.
   * Automatic posts: users with edit/delete permission on linked entity can edit.
   */
  async canEditPost(user: any, post: any): Promise<boolean> {
    if (!post) return false;

    const isAdmin = this.isAdmin(user);
    const postType = String(post.type || '').toLowerCase();
    const isUserPost = postType === 'user_post' || !post.entity_id;

    // User-created posts: only creator can edit
    if (isUserPost) {
      return this.isCreator(user, post);
    }

    if (isAdmin) return true;

    if (post.entity_id && post.entity_type) {
      const entity = await this.getEntityForPermissionCheck(post.entity_type, post.entity_id);
      if (!entity) return false;

      if (post.entity_type === 'project') return this.canEditProject(user, entity);
      if (post.entity_type === 'activity') return this.canEditActivity(user, entity);
      if (post.entity_type === 'resource') return this.canEditResource(user, entity);
    }

    return false;
  }

  /**
   * Check if user can delete a post.
   * User-created posts: only creator can delete.
   * Automatic posts: users with delete permission on linked entity can delete.
   */
  async canDeletePost(user: any, post: any): Promise<boolean> {
    if (!post) return false;

    const isAdmin = this.isAdmin(user);
    const postType = String(post.type || '').toLowerCase();
    const isUserPost = postType === 'user_post' || !post.entity_id;

    // User-created posts: creator or admin can delete
    if (isUserPost) {
      return isAdmin || this.isCreator(user, post);
    }

    if (isAdmin) return true;

    if (post.entity_id && post.entity_type) {
      const entity = await this.getEntityForPermissionCheck(post.entity_type, post.entity_id);
      if (!entity) return false;

      if (post.entity_type === 'project') return this.canDeleteProject(user, entity);
      if (post.entity_type === 'activity') return this.canDeleteActivity(user, entity);
      if (post.entity_type === 'resource') return this.canDeleteResource(user, entity);
    }

    return false;
  }

  async getEntityForPermissionCheck(entityType: string, entityId: string): Promise<any> {
    const db = getDatabase();
    const tableName = entityType === 'project' ? 'projects' : entityType === 'activity' ? 'activities' : entityType === 'resource' ? 'resources' : null;
    if (!tableName) return null;

    const result = await db.query(`SELECT * FROM ${tableName} WHERE id = $1 AND deleted_at IS NULL LIMIT 1`, [entityId]);
    const entity = result.rows?.[0];
    if (!entity) return null;

    if (entityType === 'activity') {
      let metadata = entity.metadata;
      if (typeof metadata === 'string') {
        try {
          metadata = JSON.parse(metadata);
        } catch {
          metadata = {};
        }
      }
      return {
        ...entity,
        coordinator_id: entity.coordinator_id || metadata?.coordinator_id,
        assignments: Array.isArray(metadata?.assignments) ? metadata.assignments : [],
        acl: entity.acl || metadata?.acl || {},
      };
    }

    return entity;
  }

  canViewActivity(user: any, activity: any): boolean {
    if (!activity) return false;

    const isAdmin = this.isAdmin(user);
    const isOwner = this.isEntityOwner(user, activity);

    if (isAdmin || isOwner) return true;

    if (activity.visibility === 'public') return true;

    if (Array.isArray(activity.assignments)) {
      const userId = user?.userId || user?.id || null;
      const hasAccess = activity.assignments.some((assignment: any) => {
        const targetUserIdMatch = String(assignment.targetUserId || assignment.user_id || '') === String(userId || '');
        const masking = String(assignment.masking || assignment.status || '').toLowerCase();
        return targetUserIdMatch && masking !== 'rejected';
      });
      if (hasAccess) return true;
    }

    if (this.hasACLPermission(user, activity, 'view')) return true;

    return false;
  }

  canEditActivity(user: any, activity: any): boolean {
    if (!activity) return false;

    if (this.isAdmin(user)) return true;
    const isOwner = this.isEntityOwner(user, activity);

    if (isOwner) return true;

    if (Array.isArray(activity.assignments)) {
      const userId = user?.userId || user?.id || null;
      const hasEditorAssignment = activity.assignments.some((assignment: any) => {
        const targetUserIdMatch = String(assignment.targetUserId || assignment.user_id || '') === String(userId || '');
        const masking = String(assignment.masking || assignment.status || '').toLowerCase();
        const assignmentRole = String(assignment.role || '').toLowerCase();
        return targetUserIdMatch && (assignmentRole === 'coordinator' || assignmentRole === 'editor') && masking !== 'rejected';
      });
      if (hasEditorAssignment) return true;
    }

    if (this.hasACLPermission(user, activity, 'edit')) return true;

    return false;
  }

  canDeleteActivity(user: any, activity: any): boolean {
    if (!activity) return false;

    if (this.isAdmin(user)) return true;
    const isOwner = this.isEntityOwner(user, activity);

    if (isOwner) return true;

    if (this.hasACLPermission(user, activity, 'delete')) return true;

    return false;
  }

  canEditProject(user: any, project: any): boolean {
    if (!project) return false;

    if (this.isAdmin(user)) return true;
    const isOwner = this.isEntityOwner(user, project);

    if (isOwner) return true;

    if (Array.isArray(project.team)) {
      const userId = user?.userId || user?.id || null;
      const hasEditorTeamMember = project.team.some((member: any) => {
        const memberUserId = String(member.userId || '');
        const role = String(member.role || '').toLowerCase();
        const masking = String(member.assignment?.masking || 'private').toLowerCase();
        return memberUserId === String(userId || '') && (role === 'project owner' || role === 'editor') && masking !== 'rejected';
      });
      if (hasEditorTeamMember) return true;
    }

    if (this.hasACLPermission(user, project, 'edit')) return true;

    return false;
  }

  canDeleteProject(user: any, project: any): boolean {
    if (!project) return false;

    if (this.isAdmin(user)) return true;
    const isOwner = this.isEntityOwner(user, project);

    if (isOwner) return true;

    if (this.hasACLPermission(user, project, 'delete')) return true;

    return false;
  }
}

export default new PermissionService();
