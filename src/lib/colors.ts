/** List colors. Names are stored in the database; hex values are for display. */
export const LIST_COLORS = {
  blue: '#4f7fe0',
  violet: '#8b5cf6',
  pink: '#e0569b',
  red: '#e0564f',
  orange: '#e8853a',
  yellow: '#d9a520',
  green: '#3fa66b',
  teal: '#2ba3a3',
  gray: '#8a8a93',
} as const

export type ListColor = keyof typeof LIST_COLORS

export function colorHex(name: string): string {
  return LIST_COLORS[name as ListColor] ?? LIST_COLORS.gray
}

/** Picks the first color not used yet, so new lists look distinct. */
export function nextListColor(used: string[]): ListColor {
  const names = Object.keys(LIST_COLORS) as ListColor[]
  return names.find((c) => !used.includes(c)) ?? names[used.length % names.length]
}

/** Priority is shown as a word tag, not a colored ring. 3 (normal) shows no tag. */
export const PRIORITY_STYLES = {
  1: { label: 'Must', tag: 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300', fill: 'bg-rose-500', text: 'text-rose-500' },
  2: { label: 'Should', tag: 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200', fill: 'bg-amber-500', text: 'text-amber-500' },
  3: { label: 'Normal', tag: '', fill: 'bg-faint', text: 'text-muted' },
} as const
