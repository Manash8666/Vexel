'use client';

import { useState, type ReactElement } from 'react';
import Link from 'next/link';
import { CreditCard, ArrowLeft, TrendingUp } from 'lucide-react';
import { PlanBadge } from '@/components/workspace/plan-badge';
import { UsageMeter } from '@/components/workspace/usage-meter';
import { UpgradeDialog } from '@/components/workspace/upgrade-dialog';
import { type WorkspaceDetails } from '@/lib/actions/workspace-actions';
import { createCheckout, createPortalSession } from '@/lib/actions/billing-actions';
import { type PlanType } from '@vexel/billing';

interface BillingClientProps {
  workspace: WorkspaceDetails;
}

export function WorkspaceBillingClient({ workspace }: BillingClientProps): ReactElement {
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleUpgrade = async (plan: PlanType, provider: 'stripe' | 'razorpay'): Promise<void> => {
    setErrorMessage(null);
    const result = await createCheckout(workspace.id, plan, provider);
    if (result.success && result.url) {
      window.location.href = result.url;
      return;
    }
    if (result.success && result.subscriptionId) {
      setUpgradeOpen(false);
      return;
    }
    setErrorMessage(result.error || 'Failed to create checkout session');
  };

  const handleManageBilling = async (): Promise<void> => {
    setErrorMessage(null);
    const result = await createPortalSession(workspace.id);
    if (result.success && result.url) {
      window.location.href = result.url;
      return;
    }
    setErrorMessage(result.error || 'Failed to open billing portal');
  };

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
            <CreditCard className="w-6 h-6 text-blue-400" />
            <h1 className="text-2xl font-bold tracking-tight">Billing & Usage</h1>
          </div>
        </div>

        {errorMessage && (
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
            {errorMessage}
          </div>
        )}

        <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-semibold mb-1">Current Plan</h2>
              <p className="text-sm text-zinc-400">Manage subscription & payment gateways</p>
            </div>
            <PlanBadge plan={workspace.plan} className="text-sm px-4 py-1.5" />
          </div>

          <div className="flex flex-wrap gap-3">
            {workspace.plan !== 'agency' && (
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                <TrendingUp className="w-4 h-4" />
                <span>Upgrade Plan</span>
              </button>
            )}
            {workspace.plan !== 'free' && (
              <button
                type="button"
                onClick={handleManageBilling}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium rounded-lg transition-colors"
              >
                Manage Stripe Billing
              </button>
            )}
          </div>
        </div>

        <div className="p-6 bg-zinc-950/85 backdrop-blur-xl border border-white/[0.08] rounded-xl">
          <h2 className="text-lg font-semibold mb-6">Resource Usage</h2>
          <div className="space-y-6">
            <UsageMeter
              label="Projects"
              current={workspace.usage.projectCount}
              limit={workspace.maxProjects}
            />
            <UsageMeter
              label="Editors"
              current={workspace.usage.editorCount}
              limit={workspace.maxEditors}
            />
            <UsageMeter
              label="CMS Items"
              current={workspace.usage.cmsItemCount}
              limit={workspace.maxCmsItems}
            />
            <UsageMeter
              label="AI Requests (Monthly)"
              current={workspace.aiMonthlyRequests}
              limit={workspace.aiMonthlyLimit}
            />
          </div>
        </div>
      </div>

      <UpgradeDialog
        currentPlan={workspace.plan}
        isOpen={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        onUpgrade={handleUpgrade}
      />
    </div>
  );
}
