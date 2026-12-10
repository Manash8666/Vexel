'use client';

import type { ReactElement } from 'react';
import { Lock, SlidersHorizontal } from 'lucide-react';
import type { EditorMode } from './schema';

export interface ModeToggleProps {
  mode: EditorMode;
  onChange: (nextMode: EditorMode) => void;
  className?: string;
}

/**
 * Tactile Studio / Client Mode switcher for schema-locked collaboration.
 */
export function ModeToggle({ mode, onChange, className = '' }: ModeToggleProps): ReactElement {
  return (
    <div
      role="group"
      aria-label="Editor Mode"
      className={`inline-flex items-center rounded-lg border border-white/[0.08] bg-zinc-950/85 p-0.5 backdrop-blur-xl ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange('studio')}
        aria-pressed={mode === 'studio'}
        title="Studio Mode: Full CSS, layout, formula, and structure control"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
          mode === 'studio'
            ? 'bg-zinc-800 text-zinc-50 shadow-sm'
            : 'text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <SlidersHorizontal className="h-3 w-3" />
        <span>Studio</span>
      </button>

      <button
        type="button"
        onClick={() => onChange('client')}
        aria-pressed={mode === 'client'}
        title="Client Mode: Schema-locked copy, media, and accessibility fields only"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
          mode === 'client'
            ? 'bg-sky-500/20 text-sky-200 ring-1 ring-inset ring-sky-400/30'
            : 'text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <Lock className="h-3 w-3" />
        <span>Client</span>
      </button>
    </div>
  );
}
