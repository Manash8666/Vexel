'use client';

import type { ReactElement } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Code2,
  Columns3,
  CreditCard,
  FileText,
  FolderOpen,
  Globe,
  KeyRound,
  Lock,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { useEditorStore } from '@/stores/useEditorStore';
import { usePagesStore } from '@/stores/usePagesStore';
import { useAssetsStore } from '@/stores/useAssetsStore';
import { useEditorUrl } from '@/hooks/use-editor-url';
import { buildAssetUrlMap, collectLayerAssetIds } from '@/lib/asset-utils';
import { layersToReactComponent } from '@/lib/react-export';
import type { Asset } from '@/types';

interface PaletteAction {
  id: string;
  group: 'Modes & Canvas' | 'Pages' | 'Export & Audit' | 'Workspace';
  label: string;
  hint?: string;
  icon: ReactElement;
  keywords: string;
  run: () => void;
}

/**
 * Global Cmd/Ctrl+K Command Palette with Motion spring physics and VEXEL glass tokens.
 */
export default function CommandPalette(): ReactElement {
  const router = useRouter();
  const { navigateToLayers } = useEditorUrl();

  const open = useEditorStore((s) => s.commandPaletteOpen);
  const setOpen = useEditorStore((s) => s.setCommandPaletteOpen);
  const editorMode = useEditorStore((s) => s.editorMode);
  const setEditorMode = useEditorStore((s) => s.setEditorMode);
  const multiViewport = useEditorStore((s) => s.multiViewport);
  const setMultiViewport = useEditorStore((s) => s.setMultiViewport);
  const wcagDrawerOpen = useEditorStore((s) => s.wcagDrawerOpen);
  const setWcagDrawerOpen = useEditorStore((s) => s.setWcagDrawerOpen);
  const securityDrawerOpen = useEditorStore((s) => s.securityDrawerOpen);
  const setSecurityDrawerOpen = useEditorStore((s) => s.setSecurityDrawerOpen);
  const selectedLayerId = useEditorStore((s) => s.selectedLayerId);
  const setInlineAiPromptOpen = useEditorStore((s) => s.setInlineAiPromptOpen);
  const currentPageId = useEditorStore((s) => s.currentPageId);
  const openFileManager = useEditorStore((s) => s.openFileManager);

  const pages = usePagesStore((s) => s.pages);
  const draftsByPageId = usePagesStore((s) => s.draftsByPageId);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const actions = useMemo<PaletteAction[]>(() => {
    const closeAnd = (fn: () => void) => () => {
      setOpen(false);
      fn();
    };

    const items: PaletteAction[] = [
      {
        id: 'mode-toggle',
        group: 'Modes & Canvas',
        label: editorMode === 'studio' ? 'Switch to Client Mode (Schema Locked)' : 'Switch to Studio Mode (Full Controls)',
        hint: 'Mode',
        icon: editorMode === 'studio' ? <Lock className="size-3.5 text-sky-400" /> : <SlidersHorizontal className="size-3.5 text-zinc-300" />,
        keywords: 'studio client mode lock schema editor',
        run: closeAnd(() => setEditorMode(editorMode === 'studio' ? 'client' : 'studio')),
      },
      {
        id: 'multi-viewport',
        group: 'Modes & Canvas',
        label: multiViewport ? 'Switch to Single Viewport' : 'Open Multi-Viewport Canvas (Desktop / Tablet / Mobile)',
        hint: 'Canvas',
        icon: <Columns3 className="size-3.5 text-sky-400" />,
        keywords: 'multi viewport responsive desktop tablet mobile board',
        run: closeAnd(() => setMultiViewport(!multiViewport)),
      },
      {
        id: 'inline-ai',
        group: 'Modes & Canvas',
        label: 'Edit Selected Layer with VEXEL AI',
        hint: '⌘J',
        icon: <Sparkles className="size-3.5 text-sky-400" />,
        keywords: 'ai prompt tailwind style edit layer inline',
        run: closeAnd(() => {
          if (!selectedLayerId) {
            toast.info('Select a layer on the canvas first');
            return;
          }
          setInlineAiPromptOpen(true);
        }),
      },
      {
        id: 'wcag-audit',
        group: 'Export & Audit',
        label: wcagDrawerOpen ? 'Close WCAG & SEO Audit' : 'Run Live WCAG & SEO Heading Audit',
        hint: 'Audit',
        icon: <ShieldCheck className="size-3.5 text-emerald-400" />,
        keywords: 'wcag a11y accessibility seo heading h1 audit alt',
        run: closeAnd(() => {
          if (!wcagDrawerOpen) setSecurityDrawerOpen(false);
          setWcagDrawerOpen(!wcagDrawerOpen);
        }),
      },
      {
        id: 'security-shield',
        group: 'Export & Audit',
        label: securityDrawerOpen ? 'Close Zero-Day Vulnerability Shield' : 'Run Zero-Day Vulnerability Shield',
        hint: 'Shield',
        icon: <Shield className="size-3.5 text-sky-400" />,
        keywords: 'zero-day security xss prototype pollution ssrf sanitize audit',
        run: closeAnd(() => {
          if (!securityDrawerOpen) setWcagDrawerOpen(false);
          setSecurityDrawerOpen(!securityDrawerOpen);
        }),
      },
      {
        id: 'export-react-tsx',
        group: 'Export & Audit',
        label: 'Copy Current Page as React + Tailwind JSX (.tsx)',
        hint: 'TSX',
        icon: <Code2 className="size-3.5 text-sky-400" />,
        keywords: 'export react jsx tailwind component copy code tsx',
        run: closeAnd(async () => {
          const layers = currentPageId ? draftsByPageId[currentPageId]?.layers ?? [] : [];
          if (layers.length === 0) {
            toast.error('No layers loaded on the active page');
            return;
          }
          const { getAsset } = useAssetsStore.getState();
          const assets = [...collectLayerAssetIds(layers, [])]
            .map((id) => getAsset(id))
            .filter((asset): asset is Asset => asset !== null);
          const code = layersToReactComponent(layers, buildAssetUrlMap(assets), 'VexelPage');
          await navigator.clipboard.writeText(code);
          toast.success('Copied React + Tailwind JSX component to clipboard');
        }),
      },
      {
        id: 'file-manager',
        group: 'Modes & Canvas',
        label: 'Open Media & Asset Manager',
        hint: 'R2',
        icon: <FolderOpen className="size-3.5 text-zinc-300" />,
        keywords: 'assets images videos media upload r2 files',
        run: closeAnd(() => openFileManager()),
      },
      {
        id: 'workspace-general',
        group: 'Workspace',
        label: 'Workspace General Settings',
        hint: '/workspace/settings',
        icon: <Settings className="size-3.5 text-zinc-300" />,
        keywords: 'workspace settings general team',
        run: closeAnd(() => router.push('/workspace/settings')),
      },
      {
        id: 'workspace-billing',
        group: 'Workspace',
        label: 'Workspace Billing & Plans',
        hint: '/workspace/settings/billing',
        icon: <CreditCard className="size-3.5 text-zinc-300" />,
        keywords: 'billing stripe razorpay plan subscription upgrade',
        run: closeAnd(() => router.push('/workspace/settings/billing')),
      },
      {
        id: 'workspace-domains',
        group: 'Workspace',
        label: 'Workspace Custom Domains & DNS',
        hint: '/workspace/settings/domains',
        icon: <Globe className="size-3.5 text-zinc-300" />,
        keywords: 'domains dns cname txt custom domain verify',
        run: closeAnd(() => router.push('/workspace/settings/domains')),
      },
      {
        id: 'workspace-ai-vault',
        group: 'Workspace',
        label: 'Workspace AI BYOK Vault & Models',
        hint: '/workspace/settings/ai',
        icon: <KeyRound className="size-3.5 text-sky-400" />,
        keywords: 'ai byok vault gemini ollama groq openrouter together api key',
        run: closeAnd(() => router.push('/workspace/settings/ai')),
      },
    ];

    for (const page of pages.slice(0, 12)) {
      items.push({
        id: `page-${page.id}`,
        group: 'Pages',
        label: `Open page: ${page.name}`,
        hint: page.slug || '/',
        icon: <FileText className="size-3.5 text-zinc-400" />,
        keywords: `page ${page.name} ${page.slug ?? ''} navigate`,
        run: closeAnd(() => navigateToLayers(page.id)),
      });
    }

    return items;
  }, [
    currentPageId,
    draftsByPageId,
    editorMode,
    multiViewport,
    navigateToLayers,
    openFileManager,
    pages,
    router,
    selectedLayerId,
    setEditorMode,
    setInlineAiPromptOpen,
    setMultiViewport,
    setOpen,
    setSecurityDrawerOpen,
    setWcagDrawerOpen,
    securityDrawerOpen,
    wcagDrawerOpen,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        (item.hint ?? '').toLowerCase().includes(q),
    );
  }, [actions, query]);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, filtered.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0));
        return;
      }
      if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered, open, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 pt-[14vh] px-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="VEXEL Command Palette"
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950/90 text-zinc-100 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3">
              <Search className="size-4 shrink-0 text-zinc-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Type a command, page name, or workspace setting..."
                className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
              <kbd className="rounded border border-white/[0.08] bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                ESC
              </kbd>
            </div>

            <div className="max-h-[52vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-zinc-500">
                  No matching commands for &ldquo;{query}&rdquo;
                </div>
              ) : (
                <div className="space-y-1">
                  {filtered.map((item, idx) => {
                    const isSelected = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.run}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                          isSelected
                            ? 'bg-sky-500/15 text-white ring-1 ring-inset ring-sky-500/30'
                            : 'text-zinc-300 hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          {item.icon}
                          <span className="truncate font-medium">{item.label}</span>
                        </span>
                        {item.hint && (
                          <span className="shrink-0 rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                            {item.hint}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
