/** Small number helpers shared by Insights, the weekly review and focus suggestions. */

export function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step
}

export type Confidence = 'none' | 'early' | 'medium' | 'high'

/**
 * How much to trust a pattern, from how many things it's based on.
 * 'none' means don't show it at all.
 */
export function confidence(samples: number): Confidence {
  if (samples < 5) return 'none'
  if (samples < 15) return 'early'
  if (samples < 40) return 'medium'
  return 'high'
}

export const CONFIDENCE_LABEL: Record<Exclude<Confidence, 'none'>, string> = {
  early: 'Early',
  medium: 'Fairly sure',
  high: 'Confident',
}

/** "1 task", "3 tasks" */
export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`
}

export function percent(part: number, whole: number): number {
  return whole ? Math.round((part / whole) * 100) : 0
}
