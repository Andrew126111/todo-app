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

export const PRIORITY_STYLES = {
  1: { label: 'Urgent', ring: 'border-red-500', fill: 'bg-red-500', text: 'text-red-500' },
  2: { label: 'High', ring: 'border-amber-500', fill: 'bg-amber-500', text: 'text-amber-500' },
  3: { label: 'Normal', ring: 'border-faint', fill: 'bg-muted', text: 'text-muted' },
} as const
