import { useMemo } from 'react'
import type { Task } from '../db/types'
import { energyAt, energyProfile } from '../lib/energy'
import { usePrefs } from '../lib/prefs'
import { type RankContext, manualOrder, rankTasks, scoreTask } from '../lib/priority'
import { useHour } from '../lib/useHour'
import { useToday } from '../lib/useToday'
import { useData } from './DataContext'

/** Smart ranking with everything it needs: your history, settings and the time of day. */
export function useRanking() {
  const { tasks, postponeCounts, energyCheckins, focusSessions } = useData()
  const [prefs] = usePrefs()
  const today = useToday()
  const hour = useHour()

  const profile = useMemo(
    () => energyProfile(prefs.peakTime, energyCheckins, focusSessions),
    [prefs.peakTime, energyCheckins, focusSessions],
  )
  const ctx: RankContext = {
    tasks,
    today,
    postponeCounts,
    dayEndHour: prefs.dayEndHour,
    energyNow: energyAt(profile, hour),
  }

  return {
    profile,
    ctx,
    /** Best first. */
    rank: (list: Task[]) => rankTasks(list, ctx),
    score: (task: Task) => scoreTask(task, ctx),
    /** The order Today shows: smart, or the order you dragged them into. */
    order: (list: Task[]) => (prefs.todaySort === 'manual' ? manualOrder(list) : rankTasks(list, ctx).map((r) => r.task)),
  }
}
