export interface Rect2D {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapGuideLine {
  axis: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuideLine[];
}

/**
 * Snap a coordinate onto an 8-point spatial grid.
 */
export function snapToGrid(value: number, step = 8): number {
  if (step <= 1) return Math.round(value);
  return Math.round(value / step) * step;
}

/**
 * Compute alignment snap offsets and visual guide segments relative to sibling layers.
 */
export function computeAlignmentSnap(
  active: Rect2D,
  siblings: readonly Rect2D[],
  threshold = 6,
): SnapResult {
  let snappedX = active.x;
  let snappedY = active.y;
  let bestDx = threshold + 1;
  let bestDy = threshold + 1;
  const guides: SnapGuideLine[] = [];

  const activeLeft = active.x;
  const activeCenterX = active.x + active.width / 2;
  const activeRight = active.x + active.width;
  const activeTop = active.y;
  const activeCenterY = active.y + active.height / 2;
  const activeBottom = active.y + active.height;

  for (const sib of siblings) {
    const sibXAnchors = [sib.x, sib.x + sib.width / 2, sib.x + sib.width];
    const activeXAnchors = [
      { value: activeLeft, offset: 0 },
      { value: activeCenterX, offset: active.width / 2 },
      { value: activeRight, offset: active.width },
    ];

    for (const ax of activeXAnchors) {
      for (const sx of sibXAnchors) {
        const diff = Math.abs(sx - ax.value);
        if (diff <= threshold && diff < bestDx) {
          bestDx = diff;
          snappedX = sx - ax.offset;
        }
      }
    }

    const sibYAnchors = [sib.y, sib.y + sib.height / 2, sib.y + sib.height];
    const activeYAnchors = [
      { value: activeTop, offset: 0 },
      { value: activeCenterY, offset: active.height / 2 },
      { value: activeBottom, offset: active.height },
    ];

    for (const ay of activeYAnchors) {
      for (const sy of sibYAnchors) {
        const diff = Math.abs(sy - ay.value);
        if (diff <= threshold && diff < bestDy) {
          bestDy = diff;
          snappedY = sy - ay.offset;
        }
      }
    }
  }

  for (const sib of siblings) {
    const newLeft = snappedX;
    const newCenterX = snappedX + active.width / 2;
    const newRight = snappedX + active.width;
    const newTop = snappedY;
    const newCenterY = snappedY + active.height / 2;
    const newBottom = snappedY + active.height;

    const sibXAnchors = [sib.x, sib.x + sib.width / 2, sib.x + sib.width];
    for (const sx of sibXAnchors) {
      if (Math.abs(newLeft - sx) < 0.5 || Math.abs(newCenterX - sx) < 0.5 || Math.abs(newRight - sx) < 0.5) {
        guides.push({
          axis: 'vertical',
          position: sx,
          start: Math.min(newTop, sib.y),
          end: Math.max(newBottom, sib.y + sib.height),
        });
      }
    }

    const sibYAnchors = [sib.y, sib.y + sib.height / 2, sib.y + sib.height];
    for (const sy of sibYAnchors) {
      if (Math.abs(newTop - sy) < 0.5 || Math.abs(newCenterY - sy) < 0.5 || Math.abs(newBottom - sy) < 0.5) {
        guides.push({
          axis: 'horizontal',
          position: sy,
          start: Math.min(newLeft, sib.x),
          end: Math.max(newRight, sib.x + sib.width),
        });
      }
    }
  }

  return { x: snappedX, y: snappedY, guides };
}
