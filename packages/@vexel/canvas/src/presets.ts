export type ViewportBreakpoint = 'desktop' | 'tablet' | 'mobile';

export interface ViewportPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  breakpoint: ViewportBreakpoint;
}

export const DEFAULT_VIEWPORT_PRESETS: readonly ViewportPreset[] = [
  {
    id: 'desktop',
    label: 'Desktop',
    width: 1440,
    height: 900,
    breakpoint: 'desktop',
  },
  {
    id: 'tablet',
    label: 'Tablet',
    width: 768,
    height: 1024,
    breakpoint: 'tablet',
  },
  {
    id: 'mobile',
    label: 'Mobile',
    width: 390,
    height: 844,
    breakpoint: 'mobile',
  },
];
