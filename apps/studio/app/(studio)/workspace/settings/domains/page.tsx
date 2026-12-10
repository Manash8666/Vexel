import type { ReactElement } from 'react';
import { getWorkspace } from '@/lib/actions/workspace-actions';
import { getPlanLimits } from '@vexel/billing';
import { WorkspaceDomainsClient } from '@/components/workspace/workspace-domains-client';

interface PageProps {
  searchParams: Promise<{ workspaceId?: string }>;
}

export default async function WorkspaceDomainsPage({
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

  const planLimits = getPlanLimits(workspace.plan);

  return (
    <WorkspaceDomainsClient
      initialWorkspace={workspace}
      hasCustomDomainAccess={planLimits.customDomain}
    />
  );
}
