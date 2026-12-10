import type { ReactElement } from 'react';
import Link from 'next/link';
import { BarChart3, ArrowLeft } from 'lucide-react';
import { getWorkspace } from '@/lib/actions/workspace-actions';
import { UsageMeter } from '@/components/workspace/usage-meter';

interface PageProps {
  searchParams: Promise<{ workspaceId?: string }>;
}

export default async function WorkspaceUsagePage({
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

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center space-x-4">
          <Link
            href={`/workspace/settings?workspaceId=${workspace.id}`}
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center space-x-3">
            <BarChart3 className="w-6 h-6 text-blue-400" />
            <h1 className="text-2xl font-bold tracking-tight">Usage Analytics</h1>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl">
            <h2 className="text-lg font-semibold mb-6">Projects</h2>
            <UsageMeter
              label="Projects Created"
              current={workspace.usage.projectCount}
              limit={workspace.maxProjects}
            />
            <p className="text-xs text-zinc-500 mt-4">
              Active sites within this workspace
            </p>
          </div>

          <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl">
            <h2 className="text-lg font-semibold mb-6">Team Members</h2>
            <UsageMeter
              label="Active Editors"
              current={workspace.usage.editorCount}
              limit={workspace.maxEditors}
            />
            <p className="text-xs text-zinc-500 mt-4">
              Owners, admins, and designers with editor seats
            </p>
          </div>

          <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl">
            <h2 className="text-lg font-semibold mb-6">CMS Collections</h2>
            <UsageMeter
              label="Total Items"
              current={workspace.usage.cmsItemCount}
              limit={workspace.maxCmsItems}
            />
            <p className="text-xs text-zinc-500 mt-4">
              Dynamic content items across project collections
            </p>
          </div>

          <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl">
            <h2 className="text-lg font-semibold mb-6">AI Requests</h2>
            <UsageMeter
              label="Monthly Usage"
              current={workspace.aiMonthlyRequests}
              limit={workspace.aiMonthlyLimit}
            />
            <p className="text-xs text-zinc-500 mt-4">
              AI canvas & builder mutations this billing cycle
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
