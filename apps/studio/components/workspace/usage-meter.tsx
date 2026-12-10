/**
 * Usage Meter Component
 * Progress bar showing resource usage against plan limits
 */

import type { ReactElement } from 'react';

interface UsageMeterProps {
  label: string;
  current: number;
  limit: number;
  className?: string;
}

export function UsageMeter({
  label,
  current,
  limit,
  className = '',
}: UsageMeterProps): ReactElement {
  const isUnlimited = limit === -1;
  const percentage = isUnlimited || limit <= 0 ? 0 : Math.min((current / limit) * 100, 100);
  const isNearLimit = !isUnlimited && percentage >= 80;
  const isAtLimit = !isUnlimited && percentage >= 100;

  const barColor = isAtLimit
    ? 'bg-red-500'
    : isNearLimit
      ? 'bg-amber-500'
      : 'bg-blue-500';

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between text-sm">
        <span className="text-zinc-300">{label}</span>
        <span className="text-zinc-400 font-mono text-xs">
          {current} / {isUnlimited ? 'Unlimited' : limit}
        </span>
      </div>
      {!isUnlimited && (
        <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-white/[0.06]">
          <div
            className={`h-full ${barColor} transition-all duration-300`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      )}
    </div>
  );
}
