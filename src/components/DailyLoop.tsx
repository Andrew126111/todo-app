import { useEffect } from 'react'
import { useData } from '../hooks/DataContext'
import { closeDialog, openDialog, useDialog } from '../lib/dialogs'
import { getPrefs, setPrefs } from '../lib/prefs'
import { useToday } from '../lib/useToday'
import { EveningWrap, MorningPlan } from './DailyPlan'
import { Sheet } from './Sheet'
import { PlanDay } from './PlanDay'
import { ReviewOld, SortInbox } from './Sorters'
import { WeeklyReview } from './WeeklyReview'

/** Hosts the daily-routine dialogs and opens the morning plan on the first visit of the day. */
export function DailyLoop() {
  const dialog = useDialog()
  const today = useToday()
  const { tasks, loaded } = useData()
  const hasTasks = tasks.length > 0

  useEffect(() => {
    if (!loaded || !hasTasks) return
    const prefs = getPrefs()
    // Any time before the evening wrap-up; after that, the wrap-up card takes over.
    const morning = new Date().getHours() < prefs.eveningHour
    const busy = document.querySelector('dialog[open]') || new URLSearchParams(location.search).has('task')
    if (prefs.morningPlan && prefs.lastPlanDate !== today && morning && !busy) openDialog('morning')
  }, [loaded, hasTasks, today])

  const closeMorning = () => {
    setPrefs({ lastPlanDate: today })
    closeDialog()
  }
  const closeEvening = () => {
    setPrefs({ lastWrapDate: today })
    closeDialog()
  }

  return (
    <>
      <Sheet open={dialog === 'morning'} onClose={closeMorning} label="Morning plan">
        <MorningPlan onClose={closeMorning} />
      </Sheet>
      <Sheet open={dialog === 'evening'} onClose={closeEvening} label="Evening wrap-up">
        <EveningWrap onClose={closeEvening} />
      </Sheet>
      <Sheet open={dialog === 'sortInbox'} onClose={closeDialog} label="Sort Inbox">
        <SortInbox onDone={closeDialog} />
      </Sheet>
      <Sheet open={dialog === 'review'} onClose={closeDialog} label="Review old tasks">
        <ReviewOld onDone={closeDialog} />
      </Sheet>
      <Sheet open={dialog === 'schedule'} onClose={closeDialog} label="Plan my day">
        <PlanDay onClose={closeDialog} />
      </Sheet>
      <Sheet open={dialog === 'weekly'} onClose={closeDialog} label="Weekly review">
        <WeeklyReview onClose={closeDialog} />
      </Sheet>
    </>
  )
}
