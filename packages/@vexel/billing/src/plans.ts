/**
 * VEXEL Plan Definitions
 * Defines subscription plans and their associated limits
 */

export type PlanType = 'free' | 'pro' | 'agency';

export interface PlanLimits {
  maxProjects: number;
  maxEditors: number;
  maxCmsItems: number;
  maxAiRequests: number;
  customDomain: boolean;
  whiteLabel: boolean;
  prioritySupport: boolean;
}

export const PLANS: Record<PlanType, PlanLimits> = {
  free: {
    maxProjects: 1,
    maxEditors: 1,
    maxCmsItems: 100,
    maxAiRequests: 1000,
    customDomain: false,
    whiteLabel: false,
    prioritySupport: false,
  },
  pro: {
    maxProjects: 10,
    maxEditors: 5,
    maxCmsItems: 1000,
    maxAiRequests: 10000,
    customDomain: true,
    whiteLabel: false,
    prioritySupport: false,
  },
  agency: {
    maxProjects: -1, // unlimited
    maxEditors: -1, // unlimited
    maxCmsItems: -1, // unlimited
    maxAiRequests: -1, // unlimited
    customDomain: true,
    whiteLabel: true,
    prioritySupport: true,
  },
};

export function getPlanLimits(plan: PlanType): PlanLimits {
  return PLANS[plan];
}

export function isWithinLimit(current: number, limit: number): boolean {
  if (limit === -1) return true; // unlimited
  return current < limit;
}

export function canUpgrade(currentPlan: PlanType, targetPlan: PlanType): boolean {
  const planOrder: PlanType[] = ['free', 'pro', 'agency'];
  const currentIndex = planOrder.indexOf(currentPlan);
  const targetIndex = planOrder.indexOf(targetPlan);
  return targetIndex > currentIndex;
}

export function canDowngrade(currentPlan: PlanType, targetPlan: PlanType): boolean {
  const planOrder: PlanType[] = ['free', 'pro', 'agency'];
  const currentIndex = planOrder.indexOf(currentPlan);
  const targetIndex = planOrder.indexOf(targetPlan);
  return targetIndex < currentIndex;
}
