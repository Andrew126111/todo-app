import type { FocusBackground } from './prefs'

/** The backgrounds you can pick for the Focus timer, with a swatch for the picker. */
export const FOCUS_BACKGROUNDS: { value: FocusBackground; label: string; swatch: string }[] = [
  { value: 'aurora', label: 'Aurora', swatch: 'linear-gradient(135deg, #1b1f4a, #3a2f7a 45%, #1f7a74)' },
  { value: 'rain', label: 'Rainy night', swatch: 'linear-gradient(180deg, #1d2633, #2f3d52)' },
  { value: 'sunset', label: 'Sunset', swatch: 'linear-gradient(180deg, #ffb36b, #f0727f 55%, #6b4a9e)' },
  { value: 'ocean', label: 'Ocean', swatch: 'linear-gradient(180deg, #7fd3e6, #2a7fa6 60%, #164a6e)' },
  { value: 'stars', label: 'Starry', swatch: 'radial-gradient(circle at 70% 30%, #4b3d8f, #120f2e 70%)' },
  { value: 'none', label: 'Plain', swatch: 'var(--color-sunken)' },
]
