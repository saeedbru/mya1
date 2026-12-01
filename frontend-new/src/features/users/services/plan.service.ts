import { apiClient } from '@/utils/api';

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
  planName: string;
  stars: string;
  planExpiresAt: string | null;
  extraStorageGB: number;
  extraStorageCost: number;
  limits: {
    maxProjects: number | 'unlimited';
    maxActivities: number | 'unlimited';
    maxResources: number | 'unlimited';
    storageMB: number;
  };
  usage: {
    projects: number;
    activities: number;
    resources: number;
    storageBytes: number;
  };
}

class PlanService {
  async getAllPlans(): Promise<PlanLimits[]> {
    const response = await apiClient.get('/plans');
    return response.data;
  }

  async getMyPlan(): Promise<UserPlan> {
    const response = await apiClient.get('/users/me/plan');
    return response.data;
  }

  async upgradePlan(planType: PlanType, extraStorageGB: number = 0): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post('/users/upgrade', { planType, extraStorageGB });
    return response.data;
  }
}

export default new PlanService();
