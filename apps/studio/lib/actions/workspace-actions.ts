/**
 * Workspace Server Actions
 * Workspace management, custom domain verification, usage metrics, and BYOK AI vault.
 */

'use server';

import { randomBytes } from 'crypto';
import { resolveTxt } from 'dns/promises';
import { encryptByokKey, maskSecretKey, type VexelAiProviderId } from '@vexel/ai';
import { getPlanLimits, type PlanType } from '@vexel/billing';
import { getAuthUser } from '@/lib/supabase-auth';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export interface UpdateWorkspaceData {
  name?: string;
  slug?: string;
  customDomain?: string | null;
  billingEmail?: string | null;
  aiProvider?: VexelAiProviderId;
}

export interface WorkspaceUsageStats {
  projectCount: number;
  editorCount: number;
  cmsItemCount: number;
}

export interface WorkspaceDetails {
  id: string;
  name: string;
  slug: string;
  plan: PlanType;
  customDomain: string | null;
  customDomainVerified: boolean;
  customDomainVerificationToken: string | null;
  billingEmail: string | null;
  maxProjects: number;
  maxEditors: number;
  maxCmsItems: number;
  aiProvider: VexelAiProviderId;
  aiMonthlyRequests: number;
  aiMonthlyLimit: number;
  createdAt: string;
  currentUserId: string;
  currentUserRole: 'owner' | 'admin' | 'designer' | 'client';
  usage: WorkspaceUsageStats;
}

export interface WorkspaceAiKeySummary {
  id: string;
  provider: VexelAiProviderId;
  keyHint: string | null;
  endpointUrl: string | null;
  defaultModel: string | null;
  isEnabled: boolean;
  updatedAt: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveAuthorizedWorkspace(
  requestedWorkspaceId?: string | null
): Promise<{
  workspaceId: string;
  userId: string;
  role: 'owner' | 'admin' | 'designer' | 'client';
} | null> {
  const auth = await getAuthUser();
  if (!auth) return null;

  const supabase = await getSupabaseAdmin();
  if (!supabase) return null;

  const targetId =
    requestedWorkspaceId && requestedWorkspaceId !== 'default' && UUID_REGEX.test(requestedWorkspaceId)
      ? requestedWorkspaceId
      : null;

  if (targetId) {
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('workspace_id, role')
      .eq('workspace_id', targetId)
      .eq('user_id', auth.user.id)
      .single();

    if (!membership) return null;
    return {
      workspaceId: membership.workspace_id as string,
      userId: auth.user.id,
      role: membership.role as 'owner' | 'admin' | 'designer' | 'client',
    };
  }

  const { data: firstMembership } = await supabase
    .from('workspace_members')
    .select('workspace_id, role')
    .eq('user_id', auth.user.id)
    .order('joined_at', { ascending: true })
    .limit(1)
    .single();

  if (!firstMembership) return null;
  return {
    workspaceId: firstMembership.workspace_id as string,
    userId: auth.user.id,
    role: firstMembership.role as 'owner' | 'admin' | 'designer' | 'client',
  };
}

export async function updateWorkspace(
  workspaceId: string,
  data: UpdateWorkspaceData
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx) {
      return { success: false, error: 'Not authenticated or workspace access denied' };
    }
    if (!['owner', 'admin'].includes(ctx.role)) {
      return { success: false, error: 'Only workspace owners and admins can update settings' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.slug !== undefined) updateData.slug = data.slug.trim().toLowerCase();
    if (data.customDomain !== undefined) updateData.custom_domain = data.customDomain;
    if (data.billingEmail !== undefined) updateData.billing_email = data.billingEmail?.trim() || null;
    if (data.aiProvider !== undefined) updateData.ai_provider = data.aiProvider;

    const { error } = await supabase
      .from('workspaces')
      .update(updateData)
      .eq('id', ctx.workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update workspace',
    };
  }
}

export async function getWorkspace(requestedWorkspaceId?: string): Promise<{
  success: boolean;
  data?: WorkspaceDetails;
  error?: string;
}> {
  try {
    const ctx = await resolveAuthorizedWorkspace(requestedWorkspaceId);
    if (!ctx) {
      return { success: false, error: 'Sign in to access your workspace settings' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    const { data, error } = await supabase
      .from('workspaces')
      .select(
        `
        id,
        name,
        slug,
        plan,
        custom_domain,
        custom_domain_verified,
        custom_domain_verification_token,
        billing_email,
        max_projects,
        max_editors,
        max_cms_items,
        ai_provider,
        ai_monthly_requests,
        ai_monthly_limit,
        created_at
      `
      )
      .eq('id', ctx.workspaceId)
      .single();

    if (error || !data) {
      return { success: false, error: 'Workspace not found' };
    }

    const [projectsRes, editorsRes, cmsItemsRes] = await Promise.all([
      supabase
        .from('projects')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', ctx.workspaceId),
      supabase
        .from('workspace_members')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', ctx.workspaceId)
        .in('role', ['owner', 'admin', 'designer']),
      supabase
        .from('collection_items')
        .select('id', { count: 'exact', head: true })
        .eq('is_published', false)
        .is('deleted_at', null),
    ]);

    return {
      success: true,
      data: {
        id: data.id as string,
        name: data.name as string,
        slug: data.slug as string,
        plan: data.plan as PlanType,
        customDomain: (data.custom_domain as string | null) ?? null,
        customDomainVerified: Boolean(data.custom_domain_verified),
        customDomainVerificationToken:
          (data.custom_domain_verification_token as string | null) ?? null,
        billingEmail: (data.billing_email as string | null) ?? null,
        maxProjects: data.max_projects as number,
        maxEditors: data.max_editors as number,
        maxCmsItems: data.max_cms_items as number,
        aiProvider: ((data.ai_provider as string | null) || 'gemini') as VexelAiProviderId,
        aiMonthlyRequests: (data.ai_monthly_requests as number) ?? 0,
        aiMonthlyLimit: (data.ai_monthly_limit as number) ?? 1000,
        createdAt: data.created_at as string,
        currentUserId: ctx.userId,
        currentUserRole: ctx.role,
        usage: {
          projectCount: projectsRes.count ?? 0,
          editorCount: editorsRes.count ?? 1,
          cmsItemCount: cmsItemsRes.count ?? 0,
        },
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch workspace',
    };
  }
}

export async function addCustomDomain(
  workspaceId: string,
  domain: string
): Promise<{ success: boolean; verificationToken?: string; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx || !['owner', 'admin'].includes(ctx.role)) {
      return { success: false, error: 'Insufficient permissions' };
    }

    const cleaned = domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');

    if (!cleaned || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned)) {
      return { success: false, error: 'Enter a valid domain name (e.g. studio.example.com)' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    const { data: ws } = await supabase
      .from('workspaces')
      .select('plan')
      .eq('id', ctx.workspaceId)
      .single();

    const limits = getPlanLimits((ws?.plan as PlanType) || 'free');
    if (!limits.customDomain) {
      return { success: false, error: 'Custom domains require Pro or Agency plan.' };
    }

    const token = `vexel-verify=${randomBytes(16).toString('hex')}`;
    const { error } = await supabase
      .from('workspaces')
      .update({
        custom_domain: cleaned,
        custom_domain_verified: false,
        custom_domain_verification_token: token,
        updated_at: new Date().toISOString(),
      })
      .eq('id', ctx.workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, verificationToken: token };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to configure domain',
    };
  }
}

export async function verifyCustomDomain(
  workspaceId: string
): Promise<{ success: boolean; verified: boolean; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx || !['owner', 'admin'].includes(ctx.role)) {
      return { success: false, verified: false, error: 'Insufficient permissions' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, verified: false, error: 'Database not configured' };
    }

    const { data: ws } = await supabase
      .from('workspaces')
      .select('custom_domain, custom_domain_verification_token')
      .eq('id', ctx.workspaceId)
      .single();

    if (!ws?.custom_domain || !ws?.custom_domain_verification_token) {
      return { success: false, verified: false, error: 'No custom domain configured' };
    }

    const txtHost = `_vexel-verify.${ws.custom_domain}`;
    const records = await resolveTxt(txtHost).catch(() => [] as string[][]);
    const flattened = records.map((chunks) => chunks.join(''));
    const verified = flattened.includes(ws.custom_domain_verification_token as string);

    if (!verified) {
      return {
        success: false,
        verified: false,
        error: `TXT record not found yet on ${txtHost}. DNS propagation may take a few minutes.`,
      };
    }

    const { error } = await supabase
      .from('workspaces')
      .update({
        custom_domain_verified: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', ctx.workspaceId);

    if (error) {
      return { success: false, verified: false, error: error.message };
    }

    return { success: true, verified: true };
  } catch (error) {
    return {
      success: false,
      verified: false,
      error: error instanceof Error ? error.message : 'DNS verification failed',
    };
  }
}

export async function removeCustomDomain(
  workspaceId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx || !['owner', 'admin'].includes(ctx.role)) {
      return { success: false, error: 'Insufficient permissions' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    const { error } = await supabase
      .from('workspaces')
      .update({
        custom_domain: null,
        custom_domain_verified: false,
        custom_domain_verification_token: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', ctx.workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to remove domain',
    };
  }
}

export async function getWorkspaceAiKeys(workspaceId?: string): Promise<{
  success: boolean;
  data?: WorkspaceAiKeySummary[];
  error?: string;
}> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx) {
      return { success: false, error: 'Not authenticated' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    const { data, error } = await supabase
      .from('workspace_ai_keys')
      .select('id, provider, key_hint, endpoint_url, default_model, is_enabled, updated_at')
      .eq('workspace_id', ctx.workspaceId)
      .order('provider', { ascending: true });

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: (data || []).map((row) => ({
        id: row.id as string,
        provider: row.provider as VexelAiProviderId,
        keyHint: (row.key_hint as string | null) ?? null,
        endpointUrl: (row.endpoint_url as string | null) ?? null,
        defaultModel: (row.default_model as string | null) ?? null,
        isEnabled: Boolean(row.is_enabled),
        updatedAt: row.updated_at as string,
      })),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load AI vault keys',
    };
  }
}

export async function saveWorkspaceAiKey(input: {
  workspaceId?: string;
  provider: VexelAiProviderId;
  apiKey: string;
  endpointUrl?: string;
  defaultModel?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(input.workspaceId);
    if (!ctx || !['owner', 'admin'].includes(ctx.role)) {
      return { success: false, error: 'Only owners and admins can manage AI vault keys' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    const rawKey = input.apiKey.trim() || (input.provider === 'ollama' ? 'ollama-local' : '');
    if (!rawKey) {
      return { success: false, error: 'API key is required' };
    }

    const encryptedKey = encryptByokKey(rawKey);
    const keyHint = input.provider === 'ollama' ? 'local' : maskSecretKey(rawKey);

    const { error } = await supabase
      .from('workspace_ai_keys')
      .upsert(
        {
          workspace_id: ctx.workspaceId,
          provider: input.provider,
          encrypted_key: encryptedKey,
          key_hint: keyHint,
          endpoint_url: input.endpointUrl?.trim() || null,
          default_model: input.defaultModel?.trim() || null,
          is_enabled: true,
          created_by: ctx.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'workspace_id,provider' }
      );

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save AI key',
    };
  }
}

export async function deleteWorkspaceAiKey(
  workspaceId: string,
  provider: VexelAiProviderId
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx || !['owner', 'admin'].includes(ctx.role)) {
      return { success: false, error: 'Only owners and admins can remove AI vault keys' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    const { error } = await supabase
      .from('workspace_ai_keys')
      .delete()
      .eq('workspace_id', ctx.workspaceId)
      .eq('provider', provider);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete AI key',
    };
  }
}
