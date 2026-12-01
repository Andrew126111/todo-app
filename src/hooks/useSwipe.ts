import { useRef, useState } from 'react'

/** How far (px) you have to drag before letting go triggers the action. */
export const SWIPE_THRESHOLD = 80

/**
 * Horizontal swipe for touch screens. Vertical scrolling still works:
 * a swipe only starts once the finger moves more sideways than up/down.
 * Mouse drags are ignored so clicking a task still opens it on desktop.
 */
export function useSwipe({
  onSwipeRight,
  onSwipeLeft,
  enabled = true,
}: {
  onSwipeRight?: () => void
  onSwipeLeft?: () => void
  enabled?: boolean
}) {
  const [dx, setDxState] = useState(0)
  // Latest distance, readable even before React re-renders (fast flicks).
  const dxRef = useRef(0)
  const setDx = (value: number) => {
    dxRef.current = value
    setDxState(value)
  }
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const locked = useRef<'x' | 'y' | null>(null)
  /** True right after a swipe, so the tap that ends it doesn't also open the task. */
  const justSwiped = useRef(false)

  const reset = () => {
    start.current = null
    locked.current = null
    setDragging(false)
    setDx(0)
  }

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (!enabled || e.pointerType === 'mouse') return
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
      locked.current = null
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = start.current
      if (!s || s.id !== e.pointerId) return
      const mx = e.clientX - s.x
      const my = e.clientY - s.y
      if (!locked.current) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return
        locked.current = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'
        if (locked.current === 'x') {
          try {
            // Keep receiving moves even if the finger slides off the row.
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          } catch {
            // Some browsers refuse capture for synthetic or already-ended pointers; the swipe still works.
          }
          setDragging(true)
        }
      }
      if (locked.current !== 'x') return
      // Only allow directions that have an action; resist a little past the threshold.
      let next = mx
      if (next > 0 && !onSwipeRight) next = 0
      if (next < 0 && !onSwipeLeft) next = 0
      const limit = SWIPE_THRESHOLD * 1.6
      if (Math.abs(next) > limit) next = Math.sign(next) * (limit + (Math.abs(next) - limit) * 0.2)
      setDx(next)
    },
    onPointerUp: () => {
      if (locked.current === 'x') {
        justSwiped.current = true
        setTimeout(() => (justSwiped.current = false), 50)
        const distance = dxRef.current
        if (distance >= SWIPE_THRESHOLD) onSwipeRight?.()
        else if (distance <= -SWIPE_THRESHOLD) onSwipeLeft?.()
      }
      reset()
    },
    onPointerCancel: reset,
  }

  return { dx, dragging, handlers, justSwiped }
}
