import { Pool } from 'pg';
import { getDatabase } from '@shared/database/connection';
import { getUserStorageBreakdown } from '../utils/storage.utils';

export type PlanType = 'basic' | 'professional' | 'unlimited';

export interface PlanLimits {
  maxProjects: number | 'unlimited';
  maxActivities: number | 'unlimited';
  maxResources: number | 'unlimited';
  storageMB: number;
  pricePerMonth: number;
  name: string;
  stars: string;
}

export interface UserPlan {
  planType: PlanType;
  planExpiresAt: Date | null;
  extraStorageGB: number;
  extraStorageCost: number;
  usageProjects: number;
  usageActivities: number;
  usageResources: number;
  usageStorageBytes: number;
}

export const PLAN_LIMITS: Record<PlanType, PlanLimits> = {
  basic: {
    maxProjects: 1,
    maxActivities: 5,
    maxResources: 5,
    storageMB: 100,
    pricePerMonth: 0,
    name: 'Basic Plan',
    stars: '⭐'
  },
  professional: {
    maxProjects: 5,
    maxActivities: 50,
    maxResources: 50,
    storageMB: 500,
    pricePerMonth: 500000,
    name: 'Professional Plan',
    stars: '⭐⭐'
  },
  unlimited: {
    maxProjects: 'unlimited',
    maxActivities: 'unlimited',
    maxResources: 'unlimited',
    storageMB: 2048,
    pricePerMonth: 1200000,
    name: 'Unlimited Plan',
    stars: '⭐⭐⭐'
  }
};

export const PRICE_PER_EXTRA_GB = 50000;

class PlanService {
  private db: Pool;

  constructor() {
    this.db = getDatabase();
  }

  async getUserPlan(userId: string): Promise<UserPlan | null> {
    const result = await this.db.query(
      `SELECT plan_type, plan_expires_at, extra_storage_gb, extra_storage_cost,
              usage_projects, usage_activities, usage_resources, usage_storage_bytes
       FROM users
       WHERE id = $1 AND deleted_at IS NULL`,
      [userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    const storageBreakdown = await getUserStorageBreakdown(userId);
    const actualStorageBytes = storageBreakdown.totalBytes;

    const projectsCountResult = await this.db.query(
      `SELECT COUNT(*) FROM projects WHERE creator_id = $1 AND deleted_at IS NULL`,
      [userId]
    );
    const actualProjectsCount = parseInt(projectsCountResult.rows[0]?.count || '0', 10);

    const activitiesCountResult = await this.db.query(
      `SELECT COUNT(*) FROM activities WHERE deleted_at IS NULL AND metadata->'assignments' @> $1::jsonb`,
      [JSON.stringify([{ role: 'coordinator', targetUserId: userId }])]
    );
    const actualActivitiesCount = parseInt(activitiesCountResult.rows[0]?.count || '0', 10);

    const resourcesCountResult = await this.db.query(
      `SELECT COUNT(*) FROM resources WHERE deleted_at IS NULL AND users @> $1::jsonb`,
      [JSON.stringify([{ role: 'provider', userId }])]
    );
    const actualResourcesCount = parseInt(resourcesCountResult.rows[0]?.count || '0', 10);

    return {
      planType: row.plan_type || 'basic',
      planExpiresAt: row.plan_expires_at || null,
      extraStorageGB: row.extra_storage_gb || 0,
      extraStorageCost: row.extra_storage_cost || 0,
      usageProjects: actualProjectsCount,
      usageActivities: actualActivitiesCount,
      usageResources: actualResourcesCount,
      usageStorageBytes: actualStorageBytes
    };
  }

  async canCreateProject(userId: string): Promise<{ allowed: boolean; reason?: string }> {
    const plan = await this.getUserPlan(userId);
    if (!plan) {
      return { allowed: false, reason: 'User not found' };
    }

    const limits = PLAN_LIMITS[plan.planType];
    if (limits.maxProjects === 'unlimited') {
      return { allowed: true };
    }

    if (plan.usageProjects >= limits.maxProjects) {
      return { allowed: false, reason: `You have reached the maximum number of projects (${limits.maxProjects}). Please upgrade your plan.` };
    }

    return { allowed: true };
  }

  async canCreateActivity(userId: string): Promise<{ allowed: boolean; reason?: string }> {
    const plan = await this.getUserPlan(userId);
    if (!plan) {
      return { allowed: false, reason: 'User not found' };
    }

    const limits = PLAN_LIMITS[plan.planType];
    if (limits.maxActivities === 'unlimited') {
      return { allowed: true };
    }

    if (plan.usageActivities >= limits.maxActivities) {
      return { allowed: false, reason: `You have reached the maximum number of activities (${limits.maxActivities}). Please upgrade your plan.` };
    }

    return { allowed: true };
  }

  async canCreateResource(userId: string): Promise<{ allowed: boolean; reason?: string }> {
    const plan = await this.getUserPlan(userId);
    if (!plan) {
      return { allowed: false, reason: 'User not found' };
    }

    const limits = PLAN_LIMITS[plan.planType];
    if (limits.maxResources === 'unlimited') {
      return { allowed: true };
    }

    if (plan.usageResources >= limits.maxResources) {
      return { allowed: false, reason: `You have reached the maximum number of resources (${limits.maxResources}). Please upgrade your plan.` };
    }

    return { allowed: true };
  }

  async canUploadStorage(userId: string, fileSizeBytes: number): Promise<{ allowed: boolean; reason?: string }> {
    const plan = await this.getUserPlan(userId);
    if (!plan) {
      return { allowed: false, reason: 'User not found' };
    }

    const limits = PLAN_LIMITS[plan.planType];
    const totalStorageBytes = limits.storageMB * 1024 * 1024 + (plan.extraStorageGB * 1024 * 1024 * 1024);
    const newUsage = plan.usageStorageBytes + fileSizeBytes;

    if (newUsage > totalStorageBytes) {
      return { allowed: false, reason: `You have exceeded your storage limit. Please upgrade your plan or purchase additional storage.` };
    }

    return { allowed: true };
  }

  async incrementUsage(userId: string, type: 'project' | 'activity' | 'resource', fileSizeBytes: number = 0): Promise<void> {
    const fieldMap = {
      project: 'usage_projects',
      activity: 'usage_activities',
      resource: 'usage_resources'
    };

    const updates: string[] = [
      `${fieldMap[type]} = ${fieldMap[type]} + 1`,
      `usage_storage_bytes = usage_storage_bytes + $1`,
      `updated_at = NOW()`
    ];

    await this.db.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $2 AND deleted_at IS NULL`,
      [fileSizeBytes, userId]
    );
  }

  async decrementUsage(userId: string, type: 'project' | 'activity' | 'resource', fileSizeBytes: number = 0): Promise<void> {
    const fieldMap = {
      project: 'usage_projects',
      activity: 'usage_activities',
      resource: 'usage_resources'
    };

    const updates: string[] = [
      `${fieldMap[type]} = GREATEST(${fieldMap[type]} - 1, 0)`,
      `usage_storage_bytes = GREATEST(usage_storage_bytes - $1, 0)`,
      `updated_at = NOW()`
    ];

    await this.db.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $2 AND deleted_at IS NULL`,
      [fileSizeBytes, userId]
    );
  }

  async upgradePlan(userId: string, newPlan: PlanType, extraStorageGB: number = 0): Promise<{ success: boolean; message: string }> {
    const plan = await this.getUserPlan(userId);
    if (!plan) {
      return { success: false, message: 'User not found' };
    }

    const newPlanLimits = PLAN_LIMITS[newPlan];
    const extraCost = extraStorageGB * PRICE_PER_EXTRA_GB;
    const totalCost = newPlanLimits.pricePerMonth + extraCost;

    const expiresAt = newPlan === 'unlimited' ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.db.query(
      `UPDATE users 
       SET plan_type = $1, plan_expires_at = $2, extra_storage_gb = $3, extra_storage_cost = $4,
           usage_projects = 0, usage_activities = 0, usage_resources = 0, usage_storage_bytes = 0,
           updated_at = NOW()
       WHERE id = $5 AND deleted_at IS NULL`,
      [newPlan, expiresAt, extraStorageGB, extraCost, userId]
    );

    return {
      success: true,
      message: `Successfully upgraded to ${newPlanLimits.name}. Total cost: ${totalCost.toLocaleString()} tomans/month.`
    };
  }

  async getAllPlans(): Promise<PlanLimits[]> {
    return Object.values(PLAN_LIMITS);
  }

  getPlanLimits(planType: PlanType): PlanLimits {
    return PLAN_LIMITS[planType];
  }
}

export default new PlanService();
