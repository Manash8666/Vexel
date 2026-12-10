/**
 * VEXEL Plan Enforcement
 * Middleware to check workspace limits before operations
 */

import { getPlanLimits, isWithinLimit, type PlanType } from './plans';

export interface WorkspaceUsage {
  workspaceId: string;
  plan: PlanType;
  projectCount: number;
  editorCount: number;
  cmsItemCount: number;
  aiRequestCount: number;
}

export interface EnforcementResult {
  allowed: boolean;
  reason?: string;
  currentUsage?: number;
  limit?: number;
}

export function checkProjectLimit(workspace: WorkspaceUsage): EnforcementResult {
  const limits = getPlanLimits(workspace.plan);
  const allowed = isWithinLimit(workspace.projectCount, limits.maxProjects);

  return {
    allowed,
    reason: allowed ? undefined : `Project limit exceeded. Upgrade to create more projects.`,
    currentUsage: workspace.projectCount,
    limit: limits.maxProjects,
  };
}

export function checkEditorLimit(workspace: WorkspaceUsage): EnforcementResult {
  const limits = getPlanLimits(workspace.plan);
  const allowed = isWithinLimit(workspace.editorCount, limits.maxEditors);

  return {
    allowed,
    reason: allowed ? undefined : `Editor limit exceeded. Upgrade to add more editors.`,
    currentUsage: workspace.editorCount,
    limit: limits.maxEditors,
  };
}

export function checkCmsItemLimit(workspace: WorkspaceUsage): EnforcementResult {
  const limits = getPlanLimits(workspace.plan);
  const allowed = isWithinLimit(workspace.cmsItemCount, limits.maxCmsItems);

  return {
    allowed,
    reason: allowed ? undefined : `CMS item limit exceeded. Upgrade to add more items.`,
    currentUsage: workspace.cmsItemCount,
    limit: limits.maxCmsItems,
  };
}

export function checkAiRequestLimit(workspace: WorkspaceUsage): EnforcementResult {
  const limits = getPlanLimits(workspace.plan);
  const allowed = isWithinLimit(workspace.aiRequestCount, limits.maxAiRequests);

  return {
    allowed,
    reason: allowed ? undefined : `AI request limit exceeded. Upgrade or wait for monthly reset.`,
    currentUsage: workspace.aiRequestCount,
    limit: limits.maxAiRequests,
  };
}

export function checkCustomDomainAccess(workspace: WorkspaceUsage): EnforcementResult {
  const limits = getPlanLimits(workspace.plan);
  const allowed = limits.customDomain;

  return {
    allowed,
    reason: allowed ? undefined : `Custom domains require Pro or Agency plan.`,
  };
}

export function enforceProjectLimit(workspace: WorkspaceUsage): void {
  const result = checkProjectLimit(workspace);
  if (!result.allowed) {
    throw new Error(result.reason);
  }
}

export function enforceEditorLimit(workspace: WorkspaceUsage): void {
  const result = checkEditorLimit(workspace);
  if (!result.allowed) {
    throw new Error(result.reason);
  }
}

export function enforceCmsItemLimit(workspace: WorkspaceUsage): void {
  const result = checkCmsItemLimit(workspace);
  if (!result.allowed) {
    throw new Error(result.reason);
  }
}

export function enforceAiRequestLimit(workspace: WorkspaceUsage): void {
  const result = checkAiRequestLimit(workspace);
  if (!result.allowed) {
    throw new Error(result.reason);
  }
}

export function enforceCustomDomainAccess(workspace: WorkspaceUsage): void {
  const result = checkCustomDomainAccess(workspace);
  if (!result.allowed) {
    throw new Error(result.reason);
  }
}
