import type { ReactElement } from 'react';
import { getWorkspaceMembers } from '@/lib/actions/member-actions';
import { WorkspaceMembersClient } from '@/components/workspace/workspace-members-client';

interface PageProps {
  searchParams: Promise<{ workspaceId?: string }>;
}

export default async function WorkspaceMembersPage({
  searchParams,
}: PageProps): Promise<ReactElement> {
  const params = await searchParams;
  const result = await getWorkspaceMembers(params.workspaceId);

  if (!result.success || !result.workspaceId || !result.currentUserId) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-200 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="p-6 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
            {result.error || 'Unable to load workspace members'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <WorkspaceMembersClient
      workspaceId={result.workspaceId}
      currentUserId={result.currentUserId}
      initialMembers={result.data ?? []}
    />
  );
}
