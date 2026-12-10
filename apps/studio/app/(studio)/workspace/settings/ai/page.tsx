import type { ReactElement } from 'react';
import { getWorkspace, getWorkspaceAiKeys } from '@/lib/actions/workspace-actions';
import { WorkspaceAiVaultClient } from '@/components/workspace/workspace-ai-vault-client';

interface PageProps {
  searchParams: Promise<{ workspaceId?: string }>;
}

export default async function WorkspaceAiSettingsPage({
  searchParams,
}: PageProps): Promise<ReactElement> {
  const params = await searchParams;
  const { data: workspace, error } = await getWorkspace(params.workspaceId);

  if (error || !workspace) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-200 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="p-6 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
            {error || 'Workspace not found'}
          </div>
        </div>
      </div>
    );
  }

  const keysRes = await getWorkspaceAiKeys(workspace.id);

  return (
    <WorkspaceAiVaultClient
      workspace={workspace}
      initialKeys={keysRes.data ?? []}
    />
  );
}
