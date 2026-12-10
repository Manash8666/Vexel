'use client';

import type { ReactElement } from 'react';
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Heading, ShieldAlert, X } from 'lucide-react';
import type { PageAuditReport } from './wcag-analyzer';

export interface WcagAnalyzerDrawerProps {
  report: PageAuditReport;
  onSelectNode?: (nodeId: string) => void;
  onClose?: () => void;
}

/**
 * Interactive WCAG 2.1 + SEO Heading Hierarchy audit drawer.
 */
export function WcagAnalyzerDrawer({
  report,
  onSelectNode,
  onClose,
}: WcagAnalyzerDrawerProps): ReactElement {
  const [filter, setFilter] = useState<'all' | 'error' | 'warning'>('all');

  const filteredIssues = report.issues.filter((issue) =>
    filter === 'all' ? true : issue.severity === filter,
  );

  const scoreTone =
    report.score >= 90
      ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
      : report.score >= 70
        ? 'text-amber-300 border-amber-500/30 bg-amber-500/10'
        : 'text-rose-400 border-rose-500/30 bg-rose-500/10';

  return (
    <div className="flex h-full flex-col bg-zinc-950/90 text-zinc-100 backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${scoreTone}`}>
            {report.score}/100
          </span>
          <div>
            <h2 className="text-xs font-semibold text-zinc-100">WCAG &amp; SEO Audit</h2>
            <p className="text-[10px] text-zinc-400">
              {report.errorCount} errors · {report.warningCount} warnings
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit panel"
            className="rounded-md p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {/* Heading Hierarchy Tree */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              <Heading className="h-3 w-3" />
              <span>Heading Hierarchy</span>
            </h3>
            <span className="font-mono text-[10px] text-zinc-500">
              {report.headingOutline.length} headings
            </span>
          </div>

          {report.headingOutline.length === 0 ? (
            <div className="rounded-lg border border-white/[0.06] bg-zinc-900/50 px-3 py-2 text-[11px] text-zinc-400">
              No heading elements (&lt;h1&gt;–&lt;h6&gt;) found on this page.
            </div>
          ) : (
            <ul className="space-y-1">
              {report.headingOutline.map((entry, idx) => (
                <li key={`${entry.nodeId}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => onSelectNode?.(entry.nodeId)}
                    style={{ paddingLeft: `${(entry.level - 1) * 12 + 8}px` }}
                    className="flex w-full items-center justify-between gap-2 rounded-md border border-transparent py-1.5 pr-2 text-left text-[11px] hover:border-white/[0.08] hover:bg-white/[0.04]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          entry.status === 'error'
                            ? 'bg-rose-500/20 text-rose-300'
                            : entry.status === 'warning'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        H{entry.level}
                      </span>
                      <span className="truncate text-zinc-200">{entry.text}</span>
                    </span>
                    {entry.issueMessage && (
                      <span className="shrink-0 text-[10px] text-amber-400">{entry.issueMessage}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Filterable WCAG Issues */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Findings
            </h3>
            <div className="inline-flex rounded-md border border-white/[0.08] bg-zinc-900/70 p-0.5 text-[10px]">
              {(['all', 'error', 'warning'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded px-2 py-0.5 capitalize ${
                    filter === tab ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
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
              <span>All checked WCAG &amp; SEO heading rules pass.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredIssues.map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => onSelectNode?.(issue.nodeId)}
                  className="w-full rounded-lg border border-white/[0.08] bg-zinc-900/70 p-3 text-left transition hover:border-white/[0.16] hover:bg-zinc-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {issue.severity === 'error' ? (
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      )}
                      <span className="text-xs font-medium text-zinc-100">{issue.title}</span>
                    </div>
                    <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
                      {issue.wcagRef}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-400">{issue.detail}</p>
                  <p className="mt-1.5 text-[10px] text-sky-300/90">{issue.recommendation}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
