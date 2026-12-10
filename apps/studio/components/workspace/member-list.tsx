/**
 * Member List Component
 * Displays workspace members with role controls and removal actions
 */

'use client';

import type { ReactElement } from 'react';
import { User, Trash2, Mail } from 'lucide-react';
import type { WorkspaceMemberRecord } from '@/lib/actions/member-actions';

interface MemberListProps {
  members: WorkspaceMemberRecord[];
  currentUserId: string;
  onRemove?: (memberId: string) => Promise<void> | void;
  onChangeRole?: (memberId: string, role: 'admin' | 'designer' | 'client') => Promise<void> | void;
}

const ROLE_COLORS: Record<WorkspaceMemberRecord['role'], string> = {
  owner: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
  admin: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  designer: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  client: 'bg-zinc-800/60 text-zinc-300 border-white/[0.08]',
};

const ROLE_LABELS: Record<WorkspaceMemberRecord['role'], string> = {
  owner: 'Owner',
  admin: 'Admin',
  designer: 'Designer',
  client: 'Client',
};

export function MemberList({
  members,
  currentUserId,
  onRemove,
  onChangeRole,
}: MemberListProps): ReactElement {
  return (
    <div className="space-y-2">
      {members.map((member) => {
        const isCurrentUser = member.userId === currentUserId;
        const canManage = !isCurrentUser && member.role !== 'owner';

        return (
          <div
            key={member.id}
            className="flex items-center justify-between p-4 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl hover:border-white/[0.14] transition-colors"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-zinc-900 border border-white/[0.08] rounded-full flex items-center justify-center">
                {member.user ? (
                  <User className="w-5 h-5 text-zinc-400" />
                ) : (
                  <Mail className="w-5 h-5 text-zinc-400" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  {member.user?.name || member.user?.email || 'Member'}
                  {isCurrentUser && (
                    <span className="ml-2 text-xs text-zinc-500">(You)</span>
                  )}
                </p>
                <p className="text-xs text-zinc-500">{member.user?.email ?? member.userId}</p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              {canManage && onChangeRole ? (
                <select
                  aria-label="Member role"
                  value={member.role}
                  onChange={(e) =>
                    onChangeRole(member.id, e.target.value as 'admin' | 'designer' | 'client')
                  }
                  className="px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-900 border border-white/[0.08] text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                >
                  <option value="admin">Admin</option>
                  <option value="designer">Designer</option>
                  <option value="client">Client</option>
                </select>
              ) : (
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${
                    ROLE_COLORS[member.role]
                  }`}
                >
                  {ROLE_LABELS[member.role]}
                </span>
              )}

              {canManage && onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(member.id)}
                  className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                  aria-label="Remove member"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
