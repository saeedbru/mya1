import { Request, Response, NextFunction } from 'express';
import planService from '../services/plan.service';
import { getDatabase } from '@shared/database/connection';

class PlanController {
  private db = getDatabase();

  async getAllPlans(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const plans = await planService.getAllPlans();
      res.json(plans);
    } catch (error) {
      next(error);
    }
  }

  async getMyPlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const userPlan = await planService.getUserPlan(userId);
      if (!userPlan) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }

      const planLimits = planService.getPlanLimits(userPlan.planType);

      res.json({
        planType: userPlan.planType,
        planName: planLimits.name,
        stars: planLimits.stars,
        planExpiresAt: userPlan.planExpiresAt,
        extraStorageGB: userPlan.extraStorageGB,
        extraStorageCost: userPlan.extraStorageCost,
        limits: {
          maxProjects: planLimits.maxProjects,
          maxActivities: planLimits.maxActivities,
          maxResources: planLimits.maxResources,
          storageMB: planLimits.storageMB
        },
        usage: {
          projects: userPlan.usageProjects,
          activities: userPlan.usageActivities,
          resources: userPlan.usageResources,
          storageBytes: userPlan.usageStorageBytes
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async upgradePlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const { planType, extraStorageGB } = req.body;

      if (!planType || !['basic', 'professional', 'unlimited'].includes(planType)) {
        res.status(400).json({ error: 'INVALID_PLAN', message: 'Invalid plan type' });
        return;
      }

      const result = await planService.upgradePlan(userId, planType, extraStorageGB || 0);

      if (!result.success) {
        res.status(400).json({ error: 'UPGRADE_FAILED', message: result.message });
        return;
      }

      res.json({ success: true, message: result.message });
    } catch (error) {
      next(error);
    }
  }
}

export default new PlanController();
