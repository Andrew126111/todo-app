import { getPrefs } from './prefs'

/**
 * The little reward for finishing a task: a pop and a bright ding (made in the browser,
 * no sound file), plus a tiny buzz on phones that support it.
 * Finish several in a row and each ding goes a little higher, up to a point.
 */
let ctx: AudioContext | null = null
let streak = 0
let lastAt = 0

/** Finishing another task within this long counts as "in a row". */
const STREAK_MS = 90_000

export function celebrateDone() {
  const now = Date.now()
  streak = now - lastAt < STREAK_MS ? Math.min(streak + 1, 7) : 0
  lastAt = now

  navigator.vibrate?.(12)
  if (getPrefs().doneSound) playDing(streak)
}

function audio(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    ctx ??= new AudioCtx()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function playDing(step: number) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + 0.01
  const out = ac.createGain()
  out.gain.value = 0.5
  out.connect(ac.destination)

  // The pop: a quick drop in pitch, like a bubble.
  const pop = ac.createOscillator()
  const popGain = ac.createGain()
  pop.type = 'sine'
  pop.frequency.setValueAtTime(520, t)
  pop.frequency.exponentialRampToValueAtTime(140, t + 0.07)
  popGain.gain.setValueAtTime(0.5, t)
  popGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
  pop.connect(popGain).connect(out)
  pop.start(t)
  pop.stop(t + 0.1)

  // The ding: two quick rising notes, a semitone higher for each task in a row.
  const base = 1046.5 * 2 ** (step / 12) // C6
  for (const [i, ratio] of [1, 1.5].entries()) {
    const start = t + 0.05 + i * 0.07
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = 'triangle'
    osc.frequency.value = base * ratio
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.22, start + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45)
    osc.connect(gain).connect(out)
    osc.start(start)
    osc.stop(start + 0.5)
  }
}
