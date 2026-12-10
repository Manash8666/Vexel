/**
 * Member Server Actions
 * Invite, remove, and manage workspace members with plan & role checks.
 */

'use server';

import { checkEditorLimit, type PlanType } from '@vexel/billing';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { resolveAuthorizedWorkspace } from './workspace-actions';

export interface WorkspaceMemberRecord {
  id: string;
  userId: string;
  role: 'owner' | 'admin' | 'designer' | 'client';
  joinedAt: string;
  user: {
    email: string;
    name: string | null;
  } | null;
}

export async function inviteMember(
  workspaceId: string,
  email: string,
  role: 'admin' | 'designer' | 'client'
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await resolveAuthorizedWorkspace(workspaceId);
    if (!ctx || !['owner', 'admin'].includes(ctx.role)) {
      return { success: false, error: 'Only workspace owners and admins can invite members' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    if (role !== 'client') {
      const [{ data: workspace }, { count: editorCount }] = await Promise.all([
        supabase.from('workspaces').select('plan').eq('id', ctx.workspaceId).single(),
        supabase
          .from('workspace_members')
          .select('id', { count: 'exact', head: true })
          .eq('workspace_id', ctx.workspaceId)
          .in('role', ['owner', 'admin', 'designer']),
      ]);

      const check = checkEditorLimit({
        workspaceId: ctx.workspaceId,
        plan: ((workspace?.plan as PlanType) || 'free'),
        projectCount: 0,
        editorCount: editorCount ?? 1,
        cmsItemCount: 0,
        aiRequestCount: 0,
      });

      if (!check.allowed) {
        return { success: false, error: check.reason };
      }
    }

    const { error } = await supabase.from('workspace_invitations').insert({
      workspace_id: ctx.workspaceId,
      email: email.trim().toLowerCase(),
      role,
      invited_by: ctx.userId,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to invite member',
    };
  }
}

export async function removeMember(
  workspaceId: string,
  memberId: string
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

    const { data: target } = await supabase
      .from('workspace_members')
      .select('id, role, user_id')
      .eq('id', memberId)
      .eq('workspace_id', ctx.workspaceId)
      .single();

    if (!target) {
      return { success: false, error: 'Member not found' };
    }
    if (target.role === 'owner' || target.user_id === ctx.userId) {
      return { success: false, error: 'Cannot remove workspace owner or yourself' };
    }

    const { error } = await supabase
      .from('workspace_members')
      .delete()
      .eq('id', memberId)
      .eq('workspace_id', ctx.workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to remove member',
    };
  }
}

export async function changeRole(
  workspaceId: string,
  memberId: string,
  role: 'admin' | 'designer' | 'client'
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
      .from('workspace_members')
      .update({ role })
      .eq('id', memberId)
      .eq('workspace_id', ctx.workspaceId)
      .neq('role', 'owner');

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to change role',
    };
  }
}

export async function getWorkspaceMembers(requestedWorkspaceId?: string): Promise<{
  success: boolean;
  workspaceId?: string;
  currentUserId?: string;
  data?: WorkspaceMemberRecord[];
  error?: string;
}> {
  try {
    const ctx = await resolveAuthorizedWorkspace(requestedWorkspaceId);
    if (!ctx) {
      return { success: false, error: 'Not authenticated' };
    }

    const supabase = await getSupabaseAdmin();
    if (!supabase) {
      return { success: false, error: 'Database not configured' };
    }

    const { data, error } = await supabase
      .from('workspace_members')
      .select('id, user_id, role, joined_at')
      .eq('workspace_id', ctx.workspaceId)
      .order('joined_at', { ascending: true });

    if (error) {
      return { success: false, error: error.message };
    }

    const members: WorkspaceMemberRecord[] = await Promise.all(
      (data || []).map(async (member) => {
        const userRes = await supabase.auth.admin
          .getUserById(member.user_id as string)
          .catch(() => null);
        const authUser = userRes?.data?.user ?? null;
        return {
          id: member.id as string,
          userId: member.user_id as string,
          role: member.role as WorkspaceMemberRecord['role'],
          joinedAt: member.joined_at as string,
          user: authUser
            ? {
              email: authUser.email || '',
              name: (authUser.user_metadata?.full_name as string | undefined) || null,
            }
            : null,
        };
      })
    );

    return {
      success: true,
      workspaceId: ctx.workspaceId,
      currentUserId: ctx.userId,
      data: members,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch members',
    };
  }
}
