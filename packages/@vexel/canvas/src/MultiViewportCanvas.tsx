'use client';

import type { ReactElement, ReactNode, PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Monitor, Smartphone, Tablet, ZoomIn, ZoomOut } from 'lucide-react';
import {
  type CameraState,
  clampCameraScale,
  computeMultiViewportLayout,
  DEFAULT_VIEWPORT_GAP,
  fitContentToContainer,
  zoomAroundCursor,
} from './camera';
import { DEFAULT_VIEWPORT_PRESETS, type ViewportBreakpoint, type ViewportPreset } from './presets';

export interface MultiViewportCanvasProps {
  presets?: readonly ViewportPreset[];
  activeBreakpoint?: ViewportBreakpoint;
  onSelectViewport?: (preset: ViewportPreset) => void;
  renderViewport: (preset: ViewportPreset, index: number) => ReactNode;
  className?: string;
}

function getViewportIcon(breakpoint: ViewportBreakpoint): ReactElement {
  switch (breakpoint) {
    case 'mobile':
      return <Smartphone className="h-3 w-3" />;
    case 'tablet':
      return <Tablet className="h-3 w-3" />;
    default:
      return <Monitor className="h-3 w-3" />;
  }
}

/**
 * Infinite pan/zoom multi-viewport canvas rendering Desktop, Tablet, and Mobile
 * frames simultaneously in pure browser React/DOM (zero Electron dependencies).
 */
export function MultiViewportCanvas({
  presets = DEFAULT_VIEWPORT_PRESETS,
  activeBreakpoint,
  onSelectViewport,
  renderViewport,
  className = '',
}: MultiViewportCanvasProps): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const [camera, setCamera] = useState<CameraState>({ x: 40, y: 48, scale: 0.48 });
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; camX: number; camY: number } | null>(null);

  const layout = useMemo(
    () => computeMultiViewportLayout(presets, DEFAULT_VIEWPORT_GAP),
    [presets],
  );

  const handleFitAll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCamera(fitContentToContainer(layout.totalWidth, layout.maxHeight, rect.width, rect.height, 48));
  }, [layout.maxHeight, layout.totalWidth]);

  useEffect(() => {
    handleFitAll();
  }, [handleFitAll]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        setIsSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
        setIsPanning(false);
        panStartRef.current = null;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>): void => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.92 : 1.08;
      setCamera((prev) =>
        zoomAroundCursor(prev, prev.scale * factor, {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        }),
      );
      return;
    }

    setCamera((prev) => ({
      ...prev,
      x: prev.x - e.deltaX,
      y: prev.y - e.deltaY,
    }));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const shouldPan = e.button === 1 || (e.button === 0 && isSpacePressed);
    if (!shouldPan) return;

    e.preventDefault();
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      camX: camera.x,
      camY: camera.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!isPanning || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setCamera((prev) => ({
      ...prev,
      x: panStartRef.current!.camX + dx,
      y: panStartRef.current!.camY + dy,
    }));
  };

  const handlePointerUp = (): void => {
    setIsPanning(false);
    panStartRef.current = null;
  };

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`relative h-full w-full overflow-hidden select-none bg-[#0a0a0c] ${
        isSpacePressed || isPanning ? 'cursor-grab active:cursor-grabbing' : ''
      } ${className}`}
    >
      {/* Spatial grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1px)',
          backgroundSize: `${Math.max(12, 24 * camera.scale)}px ${Math.max(12, 24 * camera.scale)}px`,
          backgroundPosition: `${camera.x}px ${camera.y}px`,
        }}
      />

      {/* Transformed multi-viewport stage */}
      <div
        className="origin-top-left will-change-transform"
        style={{
          transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
          width: layout.totalWidth,
          height: layout.maxHeight,
        }}
      >
        {layout.slots.map(({ preset, x, y }, index) => {
          const isActive = activeBreakpoint === preset.breakpoint;
          return (
            <div
              key={preset.id}
              onClick={() => onSelectViewport?.(preset)}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                width: preset.width,
              }}
              className="group"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => onSelectViewport?.(preset)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    isActive
                      ? 'border-sky-500/40 bg-sky-500/15 text-sky-200'
                      : 'border-white/[0.08] bg-zinc-900/90 text-zinc-300 hover:border-white/[0.16]'
                  }`}
                >
                  {getViewportIcon(preset.breakpoint)}
                  <span>{preset.label}</span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    {preset.width}×{preset.height}
                  </span>
                </button>
              </div>

              <div
                style={{ width: preset.width, minHeight: preset.height }}
                className={`overflow-hidden rounded-xl border bg-white shadow-2xl transition ${
                  isActive
                    ? 'border-sky-500/60 ring-2 ring-sky-500/20'
                    : 'border-white/[0.12] hover:border-white/[0.22]'
                }`}
              >
                {renderViewport(preset, index)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating camera HUD */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1 rounded-xl border border-white/[0.08] bg-zinc-950/85 p-1 text-xs text-zinc-200 shadow-2xl backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setCamera((c) => ({ ...c, scale: clampCameraScale(c.scale - 0.1) }))}
          title="Zoom out"
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[44px] text-center font-mono text-[11px] text-zinc-300">
          {Math.round(camera.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setCamera((c) => ({ ...c, scale: clampCameraScale(c.scale + 0.1) }))}
          title="Zoom in"
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <div className="mx-0.5 h-3.5 w-px bg-white/[0.08]" />
        <button
          type="button"
          onClick={handleFitAll}
          title="Fit all viewports"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
        >
          <Maximize2 className="h-3 w-3" />
          <span>Fit</span>
        </button>
      </div>
    </div>
  );
}
