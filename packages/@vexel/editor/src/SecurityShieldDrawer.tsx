'use client';

import type { ReactElement } from 'react';
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, ShieldAlert, ShieldCheck, Wand2, X } from 'lucide-react';
import type { SecurityFinding, SecurityScanReport, SecuritySeverity } from './security-scanner';

export interface SecurityShieldDrawerProps {
  report: SecurityScanReport;
  runtimeHardened?: boolean;
  onSelectNode?: (nodeId: string) => void;
  onAutoFixIssue?: (finding: SecurityFinding) => void;
  onClose?: () => void;
}

/**
 * Zero-Day Vulnerability Shield drawer: surfaces XSS sinks, prototype pollution gadgets,
 * unsafe embeds, tabnabbing, and provides one-click layer remediation.
 */
export function SecurityShieldDrawer({
  report,
  runtimeHardened = true,
  onSelectNode,
  onAutoFixIssue,
  onClose,
}: SecurityShieldDrawerProps): ReactElement {
  const [severityFilter, setSeverityFilter] = useState<'all' | SecuritySeverity>('all');

  const filteredIssues = report.issues.filter((issue) =>
    severityFilter === 'all' ? true : issue.severity === severityFilter,
  );

  const scoreBadgeClass =
    report.score >= 90
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
      : report.score >= 70
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
        : 'border-rose-500/30 bg-rose-500/10 text-rose-300';

  return (
    <div className="flex h-full flex-col bg-zinc-950/90 text-zinc-100 backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${scoreBadgeClass}`}>
            {report.score}/100
          </span>
          <div>
            <h2 className="text-xs font-semibold text-zinc-100">Zero-Day Shield</h2>
            <p className="text-[10px] text-zinc-400">
              {report.criticalCount} critical · {report.highCount} high · {report.mediumCount} medium
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Zero-Day Shield panel"
            className="rounded-md p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="rounded-xl border border-white/[0.08] bg-zinc-900/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-sky-400" />
              <span className="text-[11px] font-medium text-zinc-200">Edge Request WAF &amp; Headers</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              {runtimeHardened ? 'Active' : 'Custom'}
            </span>
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-400">
            Blocks SSRF metadata probes, path traversal, prototype pollution keys, and reflected XSS/SQLi signatures at proxy edge.
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-zinc-500">
            {report.scannedNodes} layers scanned
          </span>
          <div className="inline-flex rounded-md border border-white/[0.08] bg-zinc-900/70 p-0.5 text-[10px]">
            {(['all', 'critical', 'high', 'medium'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSeverityFilter(tab)}
                className={`rounded px-2 py-0.5 capitalize ${
                  severityFilter === tab ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>No injection sinks or unsafe layer patterns detected.</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredIssues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-lg border border-white/[0.08] bg-zinc-900/70 p-3 transition hover:border-white/[0.16]"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectNode?.(issue.nodeId)}
                    className="flex flex-1 items-start gap-1.5 text-left"
                  >
                    {issue.severity === 'critical' ? (
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    )}
                    <span className="text-xs font-medium text-zinc-100">{issue.title}</span>
                  </button>
                  <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
                    {issue.cweRef}
                  </span>
                </div>

                <p className="mt-1 text-[11px] text-zinc-400">{issue.detail}</p>
                <p className="mt-1 text-[10px] text-sky-300/90">{issue.remediation}</p>

                {issue.autoFixable && onAutoFixIssue && (
                  <div className="mt-2.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onAutoFixIssue(issue)}
                      className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/15 px-2 py-1 text-[10px] font-medium text-sky-200 hover:bg-sky-500/25"
                    >
                      <Wand2 className="h-3 w-3" />
                      <span>Auto-Sanitize</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
