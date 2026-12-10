import type { ViewportPreset } from './presets';

export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ViewportSlot {
  preset: ViewportPreset;
  x: number;
  y: number;
}

export const MIN_CAMERA_SCALE = 0.15;
export const MAX_CAMERA_SCALE = 2.5;
export const DEFAULT_VIEWPORT_GAP = 64;

export function clampCameraScale(scale: number): number {
  return Math.min(MAX_CAMERA_SCALE, Math.max(MIN_CAMERA_SCALE, scale));
}

export function zoomAroundCursor(
  camera: CameraState,
  nextScaleRaw: number,
  cursorInContainer: Point2D,
): CameraState {
  const nextScale = clampCameraScale(nextScaleRaw);
  if (nextScale === camera.scale) return camera;

  const worldX = (cursorInContainer.x - camera.x) / camera.scale;
  const worldY = (cursorInContainer.y - camera.y) / camera.scale;

  return {
    x: cursorInContainer.x - worldX * nextScale,
    y: cursorInContainer.y - worldY * nextScale,
    scale: nextScale,
  };
}

export function computeMultiViewportLayout(
  presets: readonly ViewportPreset[],
  gap = DEFAULT_VIEWPORT_GAP,
): { slots: ViewportSlot[]; totalWidth: number; maxHeight: number } {
  const slots: ViewportSlot[] = [];
  let cursorX = 0;
  let maxHeight = 0;

  for (let i = 0; i < presets.length; i += 1) {
    const preset = presets[i];
    slots.push({ preset, x: cursorX, y: 0 });
    cursorX += preset.width + (i < presets.length - 1 ? gap : 0);
    if (preset.height > maxHeight) {
      maxHeight = preset.height;
    }
  }

  return {
    slots,
    totalWidth: cursorX,
    maxHeight,
  };
}

export function fitContentToContainer(
  contentWidth: number,
  contentHeight: number,
  containerWidth: number,
  containerHeight: number,
  padding = 48,
): CameraState {
  if (contentWidth <= 0 || contentHeight <= 0 || containerWidth <= 0 || containerHeight <= 0) {
    return { x: padding, y: padding, scale: 0.5 };
  }

  const availW = Math.max(120, containerWidth - padding * 2);
  const availH = Math.max(120, containerHeight - padding * 2);
  const scale = clampCameraScale(Math.min(availW / contentWidth, availH / contentHeight, 1));

  const x = (containerWidth - contentWidth * scale) / 2;
  const y = Math.max(padding, (containerHeight - contentHeight * scale) / 2);

  return { x, y, scale };
}
