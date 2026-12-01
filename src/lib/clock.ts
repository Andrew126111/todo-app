let last = 0

/**
 * Current time as an ISO string that is always later than the previous call,
 * even within the same millisecond. Keeps event history in a reliable order.
 */
export function monotonicNow(): string {
  const t = Math.max(Date.now(), last + 1)
  last = t
  return new Date(t).toISOString()
}
