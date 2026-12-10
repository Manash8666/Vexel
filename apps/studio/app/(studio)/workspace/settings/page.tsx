import type { ReactElement } from 'react';
import Link from 'next/link';
import { Settings } from 'lucide-react';
import { getWorkspace } from '@/lib/actions/workspace-actions';
import { PlanBadge } from '@/components/workspace/plan-badge';
import { WorkspaceGeneralForm } from '@/components/workspace/workspace-general-form';

interface PageProps {
  searchParams: Promise<{ workspaceId?: string }>;
}

export default async function WorkspaceSettingsPage({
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

  const query = `?workspaceId=${workspace.id}`;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Settings className="w-6 h-6 text-blue-400" />
            <h1 className="text-2xl font-bold tracking-tight">Workspace Settings</h1>
          </div>
          <PlanBadge plan={workspace.plan} />
        </div>

        <div className="space-y-6">
          <WorkspaceGeneralForm workspace={workspace} />

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Link
              href={`/workspace/settings/members${query}`}
              className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl hover:border-white/[0.16] transition-colors"
            >
              <h3 className="font-semibold text-zinc-100 mb-1">Members</h3>
              <p className="text-sm text-zinc-400">Manage team access and roles</p>
            </Link>

            <Link
              href={`/workspace/settings/billing${query}`}
              className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl hover:border-white/[0.16] transition-colors"
            >
              <h3 className="font-semibold text-zinc-100 mb-1">Billing</h3>
              <p className="text-sm text-zinc-400">Stripe, Razorpay & plan quotas</p>
            </Link>

            <Link
              href={`/workspace/settings/domains${query}`}
              className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl hover:border-white/[0.16] transition-colors"
            >
              <h3 className="font-semibold text-zinc-100 mb-1">Domains</h3>
              <p className="text-sm text-zinc-400">Custom domains & DNS verification</p>
            </Link>

            <Link
              href={`/workspace/settings/ai${query}`}
              className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl hover:border-white/[0.16] transition-colors"
            >
              <h3 className="font-semibold text-zinc-100 mb-1">AI & BYOK Vault</h3>
              <p className="text-sm text-zinc-400">Gemini default, OSS models & encrypted keys</p>
            </Link>

            <Link
              href={`/workspace/settings/usage${query}`}
              className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl hover:border-white/[0.16] transition-colors"
            >
              <h3 className="font-semibold text-zinc-100 mb-1">Usage</h3>
              <p className="text-sm text-zinc-400">Projects, CMS & monthly AI quotas</p>
            </Link>

            <Link
              href="/vexel"
              className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl hover:border-white/[0.16] transition-colors"
            >
              <h3 className="font-semibold text-zinc-100 mb-1">Back to Studio</h3>
              <p className="text-sm text-zinc-400">Return to visual editor</p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
