'use client';

import type { FormEvent, ReactElement } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Sparkles, X } from 'lucide-react';
import { computeFloatingBarPlacement, type PlacementRect } from './inline-placement';

export interface InlineAiPromptBarProps {
  open: boolean;
  layerLabel: string;
  layerTag: string;
  anchorRect?: PlacementRect | null;
  containerSize?: { width: number; height: number };
  isSubmitting?: boolean;
  error?: string | null;
  onSubmitPrompt: (instruction: string) => Promise<void> | void;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'Refine spacing & balance',
  'Glassmorphic dark surface',
  'Tighten responsive typography',
  'Increase contrast for WCAG AA',
] as const;

/**
 * Floating glassmorphic VEXEL AI prompt bar anchored next to the selected element.
 */
export function InlineAiPromptBar({
  open,
  layerLabel,
  layerTag,
  anchorRect,
  containerSize,
  isSubmitting = false,
  error,
  onSubmitPrompt,
  onClose,
}: InlineAiPromptBarProps): ReactElement | null {
  const [instruction, setInstruction] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setInstruction('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open, layerLabel]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const placement =
    anchorRect && containerSize
      ? computeFloatingBarPlacement(anchorRect, { width: 420, height: 112 }, containerSize)
      : null;

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const trimmed = instruction.trim();
    if (!trimmed || isSubmitting) return;
    await onSubmitPrompt(trimmed);
  };

  return (
    <div
      role="dialog"
      aria-label="VEXEL AI inline style editor"
      style={
        placement
          ? {
              position: 'absolute',
              left: placement.left,
              top: placement.top,
              width: 420,
            }
          : undefined
      }
      className={`${
        placement ? '' : 'fixed bottom-6 left-1/2 -translate-x-1/2 w-[min(92vw,420px)]'
      } z-50 rounded-2xl border border-white/[0.1] bg-zinc-950/90 p-3 text-zinc-100 shadow-2xl backdrop-blur-xl`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-sky-500/20 text-sky-300">
            <Sparkles className="h-3 w-3" />
          </span>
          <span className="truncate text-[11px] font-semibold tracking-wide text-zinc-100">
            VEXEL AI
          </span>
          <span className="truncate font-mono text-[10px] text-zinc-400">
            {layerLabel} &lt;{layerTag}&gt;
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close VEXEL AI prompt"
          className="rounded-md p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={instruction}
          disabled={isSubmitting}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Describe style, layout, or copy adjustment..."
          className="flex-1 rounded-lg border border-white/[0.08] bg-zinc-900/90 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500/60 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSubmitting || !instruction.trim()}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-sky-500 px-3 text-xs font-medium text-zinc-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          <span>Apply</span>
        </button>
      </form>

      <div className="mt-2 flex flex-wrap gap-1">
        {QUICK_PROMPTS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isSubmitting}
            onClick={() => onSubmitPrompt(chip)}
            className="rounded-md border border-white/[0.08] bg-zinc-900/70 px-2 py-0.5 text-[10px] text-zinc-300 transition hover:border-sky-400/40 hover:text-white disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-[11px] text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}
