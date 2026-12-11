/**
 * Assignment Service
 * Handles rich role-based assignments with status workflow
 */

export interface Assignment {
  id: string;
  entityType: 'project' | 'activity' | 'resource';
  entityId: string;
  userId?: string;
  targetEmail?: string;
  role: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  masked?: boolean;
  assignedBy: string;
  assignedAt: string;
  respondedAt?: string;
  metadata?: any;
}

export interface AssignmentUpdate {
  status?: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  masked?: boolean;
  metadata?: any;
}

export type UserRole = 
  | 'Project Owner'
  | 'Architect'
  | 'Contractor'
  | 'Author'
  | 'Editor'
  | 'Provider'
  | 'Owner'
  | 'Seller'
  | 'Producer'
  | 'Coordinator'
  | 'Creator'
  | 'Client'
  | 'Reviewer'
  | 'Manager'
  | 'Contributor'
  | 'Viewer'
  | 'Member';

class AssignmentService {
  private roleHierarchy: Record<UserRole, number> = {
    'Project Owner': 100,
    'Owner': 95,
    'Manager': 90,
    'Coordinator': 80,
    'Architect': 70,
    'Contractor': 60,
    'Client': 55,
    'Author': 50,
    'Editor': 45,
    'Creator': 40,
    'Producer': 35,
    'Provider': 30,
    'Seller': 25,
    'Reviewer': 20,
    'Contributor': 15,
    'Member': 10,
    'Viewer': 5,
  };

  /**
   * Get role hierarchy level
   */
  getRoleLevel(role: UserRole): number {
    return this.roleHierarchy[role] || 0;
  }

  /**
   * Check if one role has higher or equal permission than another
   */
  hasHigherOrEqualRole(role1: UserRole, role2: UserRole): boolean {
    return this.getRoleLevel(role1) >= this.getRoleLevel(role2);
  }

  /**
   * Validate assignment status transition
   */
  canTransitionStatus(currentStatus: string, newStatus: string): boolean {
    const validTransitions: Record<string, string[]> = {
      'pending': ['accepted', 'rejected', 'cancelled'],
      'accepted': ['cancelled'],
      'rejected': ['pending'],
      'cancelled': ['pending'],
    };

    return validTransitions[currentStatus]?.includes(newStatus) || false;
  }

  /**
   * Create assignment with status
   */
  createAssignment(
    entityType: Assignment['entityType'],
    entityId: string,
    assignment: Omit<Assignment, 'id' | 'entityType' | 'entityId' | 'assignedAt'>
  ): Assignment {
    return {
      id: this.generateAssignmentId(),
      entityType,
      entityId,
      ...assignment,
      assignedAt: new Date().toISOString(),
    };
  }

  /**
   * Update assignment status
   */
  updateAssignment(assignment: Assignment, updates: AssignmentUpdate): Assignment {
    if (updates.status && !this.canTransitionStatus(assignment.status, updates.status)) {
      throw new Error(`Cannot transition from ${assignment.status} to ${updates.status}`);
    }

    const updated: Assignment = {
      ...assignment,
      ...updates,
    };

    if (updates.status && updates.status !== assignment.status) {
      updated.respondedAt = new Date().toISOString();
    }

    return updated;
  }

  /**
   * Check if user can assign a specific role
   */
  canAssignRole(assignerRole: UserRole, targetRole: UserRole): boolean {
    // Users can only assign roles with equal or lower hierarchy
    return this.getRoleLevel(assignerRole) >= this.getRoleLevel(targetRole);
  }

  /**
   * Get user assignments from user record
   */
  getUserAssignments(user: any): Assignment[] {
    if (!user.role_assignments || !Array.isArray(user.role_assignments)) {
      return [];
    }

    return user.role_assignments.map((assignment: any) => ({
      id: assignment.id,
      entityType: assignment.entityType,
      entityId: assignment.entityId,
      userId: assignment.userId,
      targetEmail: assignment.targetEmail,
      role: assignment.role,
      status: assignment.status || 'pending',
      masked: assignment.masked || false,
      assignedBy: assignment.assignedBy,
      assignedAt: assignment.assignedAt,
      respondedAt: assignment.respondedAt,
      metadata: assignment.metadata,
    }));
  }

  /**
   * Add assignment to user's role_assignments
   */
  addUserAssignment(user: any, assignment: Assignment): any {
    const currentAssignments = this.getUserAssignments(user);
    const updatedAssignments = [...currentAssignments, assignment];

    return {
      ...user,
      role_assignments: updatedAssignments,
    };
  }

  /**
   * Remove assignment from user's role_assignments
   */
  removeUserAssignment(user: any, assignmentId: string): any {
    const currentAssignments = this.getUserAssignments(user);
    const updatedAssignments = currentAssignments.filter(a => a.id !== assignmentId);

    return {
      ...user,
      role_assignments: updatedAssignments,
    };
  }

  /**
   * Get assignments by entity
   */
  getEntityAssignments(entity: any): Assignment[] {
    if (!entity.assignments || !Array.isArray(entity.assignments)) {
      return [];
    }

    return entity.assignments.map((assignment: any) => ({
      id: assignment.id,
      entityType: assignment.entityType,
      entityId: assignment.entityId,
      userId: assignment.userId,
      targetEmail: assignment.targetEmail,
      role: assignment.role,
      status: assignment.status || 'pending',
      masked: assignment.masked || false,
      assignedBy: assignment.assignedBy,
      assignedAt: assignment.assignedAt,
      respondedAt: assignment.respondedAt,
      metadata: assignment.metadata,
    }));
  }

  /**
   * Get pending assignments for a user
   */
  getPendingAssignments(user: any): Assignment[] {
    return this.getUserAssignments(user).filter(a => a.status === 'pending');
  }

  /**
   * Get accepted assignments for a user
   */
  getAcceptedAssignments(user: any): Assignment[] {
    return this.getUserAssignments(user).filter(a => a.status === 'accepted');
  }

  /**
   * Get assignments by role
   */
  getAssignmentsByRole(user: any, role: UserRole): Assignment[] {
    return this.getUserAssignments(user).filter(a => a.role === role);
  }

  /**
   * Check if user has a specific role on an entity
   */
  hasRoleOnEntity(user: any, entityType: string, entityId: string, role: UserRole): boolean {
    const isAdmin = user?.role === 'admin' || user?.type === 'admin';
    return this.getUserAssignments(user).some(
      a => a.entityType === entityType &&
           a.entityId === entityId &&
           a.role === role &&
           (isAdmin || a.status === 'accepted')
    );
  }

  /**
   * Get all roles a user has on an entity
   */
  getRolesOnEntity(user: any, entityType: string, entityId: string): UserRole[] {
    const isAdmin = user?.role === 'admin' || user?.type === 'admin';
    return this.getUserAssignments(user)
      .filter(a => a.entityType === entityType && a.entityId === entityId && (isAdmin || a.status === 'accepted'))
      .map(a => a.role as UserRole);
  }

  /**
   * Generate unique assignment ID
   */
  private generateAssignmentId(): string {
    return `assignment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Mask assignment details for privacy
   */
  maskAssignment(assignment: Assignment, shouldMask: boolean): Assignment {
    if (!shouldMask) {
      return assignment;
    }

    return {
      ...assignment,
      userId: undefined,
      targetEmail: assignment.targetEmail ? this.maskEmail(assignment.targetEmail) : undefined,
      assignedBy: this.maskUserId(assignment.assignedBy),
    };
  }

  /**
   * Mask email address
   */
  private maskEmail(email: string): string {
    const [localPart, domain] = email.split('@');
    if (!localPart || !domain) return email;
    
    const maskedLocal = localPart.length > 3 
      ? localPart.substring(0, 2) + '*'.repeat(localPart.length - 3) + localPart.substring(localPart.length - 1)
      : localPart[0] + '*'.repeat(localPart.length - 1);
    
    return `${maskedLocal}@${domain}`;
  }

  /**
   * Mask user ID
   */
  private maskUserId(userId: string): string {
    if (userId.length < 8) return '***';
    return userId.substring(0, 4) + '***' + userId.substring(userId.length - 4);
  }
}

export default new AssignmentService();
