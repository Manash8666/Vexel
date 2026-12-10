/**
 * Plan Badge Component
 * Visual indicator for workspace subscription plan
 */

import type { ReactElement } from 'react';
import { type PlanType } from '@vexel/billing';

interface PlanBadgeProps {
  plan: PlanType;
  className?: string;
}

export function PlanBadge({ plan, className = '' }: PlanBadgeProps): ReactElement {
  const styles: Record<PlanType, string> = {
    free: 'bg-zinc-800/60 text-zinc-300 border-white/[0.08]',
    pro: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    agency: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  };

  const labels: Record<PlanType, string> = {
    free: 'Free',
    pro: 'Pro',
    agency: 'Agency',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${styles[plan]} ${className}`}
    >
      {labels[plan]}
    </span>
  );
}
