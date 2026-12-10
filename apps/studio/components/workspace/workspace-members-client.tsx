'use client';

import { useState, type ReactElement } from 'react';
import Link from 'next/link';
import { Users, UserPlus, ArrowLeft } from 'lucide-react';
import { MemberList } from '@/components/workspace/member-list';
import { InviteDialog } from '@/components/workspace/invite-dialog';
import {
  changeRole,
  getWorkspaceMembers,
  inviteMember,
  removeMember,
  type WorkspaceMemberRecord,
} from '@/lib/actions/member-actions';

interface WorkspaceMembersClientProps {
  workspaceId: string;
  currentUserId: string;
  initialMembers: WorkspaceMemberRecord[];
}

export function WorkspaceMembersClient({
  workspaceId,
  currentUserId,
  initialMembers,
}: WorkspaceMembersClientProps): ReactElement {
  const [members, setMembers] = useState<WorkspaceMemberRecord[]>(initialMembers);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const reloadMembers = async (): Promise<void> => {
    const res = await getWorkspaceMembers(workspaceId);
    if (res.success && res.data) {
      setMembers(res.data);
    }
  };

  const handleInvite = async (
    email: string,
    role: 'admin' | 'designer' | 'client'
  ): Promise<void> => {
    const res = await inviteMember(workspaceId, email, role);
    if (!res.success) {
      throw new Error(res.error || 'Failed to invite member');
    }
    await reloadMembers();
  };

  const handleRemove = async (memberId: string): Promise<void> => {
    setErrorMessage(null);
    const res = await removeMember(workspaceId, memberId);
    if (res.success) {
      await reloadMembers();
    } else {
      setErrorMessage(res.error || 'Failed to remove member');
    }
  };

  const handleChangeRole = async (
    memberId: string,
    role: 'admin' | 'designer' | 'client'
  ): Promise<void> => {
    setErrorMessage(null);
    const res = await changeRole(workspaceId, memberId, role);
    if (res.success) {
      await reloadMembers();
    } else {
      setErrorMessage(res.error || 'Failed to update role');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link
              href={`/workspace/settings?workspaceId=${workspaceId}`}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center space-x-3">
              <Users className="w-6 h-6 text-blue-400" />
              <h1 className="text-2xl font-bold tracking-tight">Workspace Members</h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite Member</span>
          </button>
        </div>

        {errorMessage && (
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
            {errorMessage}
          </div>
        )}

        <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl">
          {members.length === 0 ? (
            <div className="text-center py-8 text-zinc-500">No members found</div>
          ) : (
            <MemberList
              members={members}
              currentUserId={currentUserId}
              onRemove={handleRemove}
              onChangeRole={handleChangeRole}
            />
          )}
        </div>
      </div>

      <InviteDialog
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onInvite={handleInvite}
      />
    </div>
  );
}
