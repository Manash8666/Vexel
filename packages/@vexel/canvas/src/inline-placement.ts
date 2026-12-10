export interface PlacementRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FloatingBarPosition {
  left: number;
  top: number;
  placement: 'above' | 'below';
}

const DEFAULT_MARGIN = 12;
const DEFAULT_GAP = 10;

/**
 * Compute viewport-clamped floating bar coordinates near the selected element.
 */
export function computeFloatingBarPlacement(
  selectionRect: PlacementRect,
  barSize: { width: number; height: number },
  bounds: { width: number; height: number },
  margin = DEFAULT_MARGIN,
): FloatingBarPosition {
  const maxLeft = Math.max(margin, bounds.width - barSize.width - margin);
  const centeredLeft = selectionRect.left + selectionRect.width / 2 - barSize.width / 2;
  const left = Math.min(maxLeft, Math.max(margin, centeredLeft));

  const belowTop = selectionRect.top + selectionRect.height + DEFAULT_GAP;
  const fitsBelow = belowTop + barSize.height + margin <= bounds.height;

  const aboveTop = selectionRect.top - barSize.height - DEFAULT_GAP;
  const fitsAbove = aboveTop >= margin;

  if (fitsBelow) {
    return { left, top: belowTop, placement: 'below' };
  }
  if (fitsAbove) {
    return { left, top: aboveTop, placement: 'above' };
  }

  const clampedTop = Math.min(
    Math.max(margin, bounds.height - barSize.height - margin),
    Math.max(margin, belowTop),
  );
  return { left, top: clampedTop, placement: 'below' };
}
