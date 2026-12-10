/**
 * Upgrade Dialog Component
 * Plan upgrade flow with Razorpay (India/UPI) or Stripe (Global)
 */

'use client';

import { useState, type ReactElement } from 'react';
import { X, Check, Zap, Crown } from 'lucide-react';
import { type PlanType, PLANS } from '@vexel/billing';

interface UpgradeDialogProps {
  currentPlan: PlanType;
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: (plan: PlanType, provider: 'stripe' | 'razorpay') => Promise<void>;
}

const PLAN_CARD_CONFIG: Array<{
  type: 'pro' | 'agency';
  name: string;
  icon: ReactElement;
  selectedClasses: string;
  iconClasses: string;
}> = [
  {
    type: 'pro',
    name: 'Pro',
    icon: <Zap className="w-5 h-5" />,
    selectedClasses: 'border-blue-500 bg-blue-500/10',
    iconClasses: 'text-blue-400',
  },
  {
    type: 'agency',
    name: 'Agency',
    icon: <Crown className="w-5 h-5" />,
    selectedClasses: 'border-purple-500 bg-purple-500/10',
    iconClasses: 'text-purple-400',
  },
];

export function UpgradeDialog({
  currentPlan,
  isOpen,
  onClose,
  onUpgrade,
}: UpgradeDialogProps): ReactElement | null {
  const [selectedPlan, setSelectedPlan] = useState<'pro' | 'agency'>('pro');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleUpgrade = async (provider: 'stripe' | 'razorpay'): Promise<void> => {
    setLoading(true);
    try {
      await onUpgrade(selectedPlan, provider);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-zinc-950/90 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-white/[0.08]">
          <h2 className="text-lg font-semibold text-zinc-100">Upgrade Workspace Plan</h2>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-zinc-800 rounded-lg transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            {PLAN_CARD_CONFIG.map((plan) => {
              const limits = PLANS[plan.type];
              const isSelected = selectedPlan === plan.type;
              const isCurrent = currentPlan === plan.type;

              return (
                <button
                  key={plan.type}
                  type="button"
                  onClick={() => setSelectedPlan(plan.type)}
                  disabled={isCurrent}
                  className={`p-6 border rounded-xl text-left transition-all ${
                    isSelected
                      ? plan.selectedClasses
                      : 'border-white/[0.08] hover:border-white/[0.16]'
                  } ${isCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className={plan.iconClasses}>{plan.icon}</div>
                    {isCurrent && (
                      <span className="text-xs text-zinc-400">Current Plan</span>
                    )}
                  </div>

                  <h3 className="text-lg font-semibold text-zinc-100 mb-3">{plan.name}</h3>

                  <ul className="space-y-2 text-sm text-zinc-400">
                    <li className="flex items-center space-x-2">
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>
                        {limits.maxProjects === -1 ? 'Unlimited' : limits.maxProjects} Projects
                      </span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>
                        {limits.maxEditors === -1 ? 'Unlimited' : limits.maxEditors} Editors
                      </span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>
                        {limits.maxCmsItems === -1 ? 'Unlimited' : limits.maxCmsItems} CMS Items
                      </span>
                    </li>
                    {limits.customDomain && (
                      <li className="flex items-center space-x-2">
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>Custom Domains</span>
                      </li>
                    )}
                  </ul>
                </button>
              );
            })}
          </div>

          <div className="border-t border-white/[0.08] pt-6">
            <p className="text-sm text-zinc-400 mb-4">Select payment gateway:</p>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleUpgrade('stripe')}
                disabled={loading || currentPlan === selectedPlan}
                className="px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {loading ? 'Processing...' : 'Pay with Stripe (Global)'}
              </button>
              <button
                type="button"
                onClick={() => handleUpgrade('razorpay')}
                disabled={loading || currentPlan === selectedPlan}
                className="px-4 py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {loading ? 'Processing...' : 'Pay with Razorpay (UPI / India)'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
