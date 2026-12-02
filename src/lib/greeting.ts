/**
 * The greeting at the top of Today, like "Good evening, Sam" or "Back at it, Sam".
 * It changes from day to day (and with the time of day), but stays the same within one part of a day,
 * so it doesn't flicker while you use the app.
 *
 * `{, name}` becomes ", Sam" with a name, or disappears without one.
 */

type Period = 'morning' | 'afternoon' | 'evening' | 'night'

const BY_PERIOD: Record<Period, string[]> = {
  morning: [
    'Good morning{, name}', 'Morning{, name}', 'Rise and shine{, name}', 'Fresh start{, name}',
    'Coffee first{, name}?', 'Up and at ’em{, name}', 'Early bird{, name}', 'New day, new you',
  ],
  afternoon: [
    'Good afternoon{, name}', 'Afternoon{, name}', 'Halfway there{, name}',
    'Snack break{, name}?', 'Keep it rolling{, name}', 'Post-lunch push{, name}',
  ],
  evening: [
    'Good evening{, name}', 'Evening{, name}', 'Winding down{, name}?',
    'Golden hour{, name}', 'Last stretch{, name}', 'Almost done{, name}',
  ],
  night: [
    'Hello, night owl', 'Still up{, name}?', 'Late one{, name}?',
    'Midnight snack{, name}?', 'The moon says hi{, name}', 'Burning the midnight oil',
  ],
}

const ANY_TIME = [
  'Hello{, name}', 'Hey{, name}', 'Hi there{, name}', 'Welcome back{, name}', 'Back at it{, name}', 'Nice to see you{, name}',
  'Look who’s here{, name}', 'Hey hey{, name}', 'Howdy{, name}', 'Oh hey{, name}', 'Let’s get it{, name}',
  'You got this{, name}', 'Ready when you are{, name}', 'One thing at a time{, name}',
]

/** The plain greeting for the time of day, used when variety is off. */
const PLAIN: Record<Period, string> = {
  morning: 'Good morning{, name}',
  afternoon: 'Good afternoon{, name}',
  evening: 'Good evening{, name}',
  night: 'Hello, night owl',
}

export function periodOf(hour: number): Period {
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 22) return 'evening'
  return 'night'
}

export function greetingFor(hour: number, date: string, name: string, vary = true): string {
  const period = periodOf(hour)
  let template = PLAIN[period]
  if (vary) {
    // Half the choices fit the time of day, the rest work any time.
    const choices = [...BY_PERIOD[period], ...ANY_TIME]
    template = choices[hash(`${date}:${period}`) % choices.length]
  }
  const first = name.trim().split(/\s+/)[0] ?? ''
  return template.replace('{, name}', first ? `, ${first}` : '')
}

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
