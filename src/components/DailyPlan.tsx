import clsx from 'clsx'
import { ArrowRight, CalendarClock, Check, ChevronsRight, Moon, Sun, Trash2, X } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import { doneToday, inboxTasks, todayTasks, totalEstimate } from '../db/selectors'
import { addEnergyCheckin, deleteTask, moveTasks, restoreTask } from '../db/tasks'
import type { EnergyCheckin, Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { useDateShortcuts } from '../hooks/useDateShortcuts'
import { colorHex } from '../lib/colors'
import { formatDueDate, formatMinutes, formatShortDate, formatTime, fromISODate } from '../lib/dates'
import { openDialog } from '../lib/dialogs'
import { setPrefs, usePrefs } from '../lib/prefs'
import { completeWithUndo } from '../lib/taskActions'
import { showToast } from '../lib/toast'
import { useHour } from '../lib/useHour'
import { BrainDump } from './BrainDump'
import { SortInbox } from './Sorters'

type Step = 'overdue' | 'today' | 'inbox' | 'capture' | 'energy' | 'ready'

/** A daily routine of about 30 seconds: clear yesterday, confirm today, empty your head. */
export function MorningPlan({ onClose }: { onClose: () => void }) {
  const { tasks } = useData()
  const d = useDateShortcuts()
  const [prefs] = usePrefs()
  const hour = useHour()
  const navigate = useNavigate()

  // Decide the steps once, when the plan opens.
  const [steps] = useState<Step[]>(() => {
    const s: Step[] = []
    if (todayTasks(tasks, d.today).overdue.length) s.push('overdue')
    s.push('today')
    if (inboxTasks(tasks).length) s.push('inbox')
    s.push('capture')
    if (prefs.energyCheckin) s.push('energy')
    s.push('ready')
    return s
  })
  const [index, setIndex] = useState(0)
  const step = steps[index]
  const next = () => setIndex((i) => Math.min(i + 1, steps.length - 1))
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="flex min-h-[70dvh] flex-col p-5 md:min-h-0">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{formatShortDate(fromISODate(d.today))}</p>
          <h2 className="text-xl font-semibold tracking-tight">{greeting}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Skip the plan for today"
          title="Skip for today"
          className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-text"
        >
          <X className="size-5" />
        </button>
      </div>

      <Dots count={steps.length} index={index} />

      <div key={step} className="mt-5 flex-1 animate-[fade-in_200ms_ease-out]">
        {step === 'overdue' && <OverdueStep />}
        {step === 'today' && <TodayStep />}
        {step === 'inbox' && <InboxStep onDone={next} />}
        {step === 'capture' && <CaptureStep />}
        {step === 'energy' && <EnergyStep onDone={next} />}
        {step === 'ready' && <ReadyStep />}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIndex((i) => i - 1)}
          className={clsx(
            'rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken hover:text-text',
            index === 0 && 'invisible',
          )}
        >
          Back
        </button>
        {step === 'ready' ? (
          <button
            type="button"
            onClick={() => {
              onClose()
              navigate('/today')
            }}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-text"
          >
            Start my day
          </button>
        ) : (
          <button
            type="button"
            onClick={next}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text"
          >
            {step === 'inbox' || step === 'energy' ? 'Skip' : 'Next'}
            <ArrowRight className="size-4" />
          </button>
        )}
      </div>
    </div>
  )
}

function OverdueStep() {
  const { tasks } = useData()
  const d = useDateShortcuts()
  const { overdue } = todayTasks(tasks, d.today)

  return (
    <>
      <StepTitle
        title="Left over from before"
        text="Bring them into today, push them back, or let them go."
        action={
          overdue.length > 1 && (
            <SmallButton onClick={() => void moveAll(overdue, d.today, 'today')}>Move all to today</SmallButton>
          )
        }
      />
      {overdue.length === 0 ? (
        <AllClear text="All caught up." />
      ) : (
        <ul className="divide-y divide-line">
          {overdue.map((t) => (
            <PlanRow key={t.id} task={t} sub={`Was due ${dueLabel(t.dueDate!, d.today)}`}>
              <RowAction label="Today" icon={<Sun className="size-3.5" />} onClick={() => void moveTasks([t.id], d.today)} />
              <RowAction label="Tomorrow" icon={<ChevronsRight className="size-3.5" />} onClick={() => void moveTasks([t.id], d.tomorrow)} />
              <RowAction label="Done" icon={<Check className="size-3.5" />} onClick={() => void completeWithUndo(t.id)} />
              <RowAction label="Delete" icon={<Trash2 className="size-3.5" />} danger onClick={() => void deleteWithToast(t)} />
            </PlanRow>
          ))}
        </ul>
      )}
    </>
  )
}

function TodayStep() {
  const { tasks } = useData()
  const d = useDateShortcuts()
  const { today } = todayTasks(tasks, d.today)
  const { minutes, estimated } = totalEstimate(today)
  const heavy = minutes > 6 * 60 || today.length > 8

  return (
    <>
      <StepTitle
        title={today.length ? `Today: ${today.length} ${today.length === 1 ? 'task' : 'tasks'}` : 'Today'}
        text={
          today.length
            ? 'Anything that can wait? Push it to tomorrow.'
            : "Nothing is due today yet. You'll add things in a moment."
        }
      />
      {today.length > 0 && (
        <ul className="divide-y divide-line">
          {today.map((t) => (
            <PlanRow key={t.id} task={t} sub={t.dueTime ? formatTime(t.dueTime) : undefined}>
              <RowAction label="Tomorrow" icon={<ChevronsRight className="size-3.5" />} onClick={() => void moveTasks([t.id], d.tomorrow)} />
            </PlanRow>
          ))}
        </ul>
      )}
      {estimated > 0 && (
        <p className={clsx('mt-4 rounded-lg px-3 py-2 text-sm', heavy ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400' : 'bg-sunken text-muted')}>
          About {formatMinutes(minutes)} planned
          {estimated < today.length && ` (${estimated} of ${today.length} have estimates)`}.
          {heavy && " That's a full day. Is there something you can move?"}
        </p>
      )}
      {estimated === 0 && heavy && (
        <p className="mt-4 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
          That's a lot for one day. Is there something you can move?
        </p>
      )}
    </>
  )
}

function InboxStep({ onDone }: { onDone: () => void }) {
  return (
    <>
      <StepTitle title="Sort your Inbox" text="Quick decisions: today, later, or never. Skip to do it later." />
      <SortInbox embedded onDone={onDone} />
    </>
  )
}

function CaptureStep() {
  return (
    <>
      <StepTitle
        title="Anything else on your mind?"
        text="Get it out of your head. One per line. Add “today” or a day to schedule it."
      />
      <BrainDump embedded defaults={{}} onDone={() => {}} />
    </>
  )
}

const ENERGY: { level: EnergyCheckin['level']; label: string }[] = [
  { level: 1, label: 'Very low' },
  { level: 2, label: 'Low' },
  { level: 3, label: 'Okay' },
  { level: 4, label: 'Good' },
  { level: 5, label: 'Great' },
]

function EnergyStep({ onDone }: { onDone: () => void }) {
  return (
    <>
      <StepTitle
        title="How's your energy?"
        text="Over time this helps the app notice when you do your best work. You can turn this question off in Settings."
      />
      <div role="radiogroup" aria-label="Energy level" className="grid grid-cols-5 gap-2">
        {ENERGY.map(({ level, label }) => (
          <button
            key={level}
            type="button"
            role="radio"
            aria-checked={false}
            onClick={async () => {
              await addEnergyCheckin(level)
              onDone()
            }}
            className="flex flex-col items-center gap-2 rounded-xl bg-sunken px-1 py-3 text-xs text-muted hover:bg-accent-soft hover:text-text"
          >
            <span className="flex h-6 items-end gap-0.5" aria-hidden>
              {[1, 2, 3, 4, 5].map((bar) => (
                <span
                  key={bar}
                  className={clsx('w-1 rounded-full', bar <= level ? 'bg-accent' : 'bg-line')}
                  style={{ height: `${bar * 20}%` }}
                />
              ))}
            </span>
            {label}
          </button>
        ))}
      </div>
    </>
  )
}

function ReadyStep() {
  const { tasks } = useData()
  const d = useDateShortcuts()
  const { today, overdue } = todayTasks(tasks, d.today)
  const count = today.length + overdue.length
  const { minutes } = totalEstimate([...today, ...overdue])

  return (
    <div className="flex flex-col items-center py-6 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-accent-soft">
        <Sun className="size-6 text-accent" />
      </div>
      <p className="text-lg font-semibold">You're set</p>
      <p className="mt-1 max-w-xs text-sm text-muted">
        {count === 0
          ? 'A clear day. Add things as they come up with the + button.'
          : `${count} ${count === 1 ? 'task' : 'tasks'} today${minutes ? `, about ${formatMinutes(minutes)}` : ''}. One at a time.`}
      </p>
      {count > 1 && (
        <button
          type="button"
          onClick={() => {
            // Counts as finishing the morning plan.
            setPrefs({ lastPlanDate: d.today })
            openDialog('schedule')
          }}
          className="mt-4 flex items-center gap-1.5 rounded-lg bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent"
        >
          <CalendarClock className="size-4" />
          Suggest an order for my day
        </button>
      )}
    </div>
  )
}

/** End of day: see what you did, and move what's left. */
export function EveningWrap({ onClose }: { onClose: () => void }) {
  const { tasks } = useData()
  const d = useDateShortcuts()
  const done = doneToday(tasks, d.today)
  const { today, overdue } = todayTasks(tasks, d.today)
  const left = [...overdue, ...today]

  return (
    <div className="flex flex-col p-5">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{formatShortDate(fromISODate(d.today))}</p>
          <h2 className="text-xl font-semibold tracking-tight">Wrapping up</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-text"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="rounded-xl bg-accent-soft px-4 py-3">
        <p className="font-medium">
          {done.length === 0
            ? 'No tasks checked off today.'
            : `You finished ${done.length} ${done.length === 1 ? 'task' : 'tasks'} today.`}
        </p>
        {done.length > 0 && (
          <ul className="mt-1.5 flex flex-col gap-0.5 text-sm text-muted">
            {done.slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-center gap-2 truncate">
                <Check className="size-3.5 shrink-0 text-accent" strokeWidth={3} />
                {t.title}
              </li>
            ))}
            {done.length > 5 && <li className="pl-5">and {done.length - 5} more</li>}
          </ul>
        )}
        {done.length === 0 && <p className="mt-0.5 text-sm text-muted">Some days are like that. Tomorrow is a fresh start.</p>}
      </div>

      <div className="mt-6">
        <StepTitle
          title={left.length ? 'Still open' : 'Nothing left over'}
          text={left.length ? 'Move them so tomorrow starts clean.' : 'Tomorrow starts clean.'}
          action={
            left.length > 1 && (
              <SmallButton onClick={() => void moveAll(left, d.tomorrow, 'tomorrow')}>Move all to tomorrow</SmallButton>
            )
          }
        />
        {left.length > 0 && (
          <ul className="divide-y divide-line">
            {left.map((t) => (
              <PlanRow key={t.id} task={t}>
                <RowAction label="Tomorrow" icon={<ChevronsRight className="size-3.5" />} onClick={() => void moveTasks([t.id], d.tomorrow)} />
                <RowAction label="Next week" icon={<ArrowRight className="size-3.5" />} onClick={() => void moveTasks([t.id], d.nextWeek)} />
                <RowAction label="Done" icon={<Check className="size-3.5" />} onClick={() => void completeWithUndo(t.id)} />
              </PlanRow>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-text"
        >
          <Moon className="size-4" />
          Done for today
        </button>
      </div>
    </div>
  )
}

// ---------- shared pieces ----------

/** "yesterday", "Monday", "Nov 29" — lowercase only the relative words. */
function dueLabel(date: string, today: string): string {
  const label = formatDueDate(date, today)
  return /^(Yesterday|Today|Tomorrow)$/.test(label) ? label.toLowerCase() : label
}

async function moveAll(tasks: Task[], date: string, label: string) {
  const undo = await moveTasks(
    tasks.map((t) => t.id),
    date,
  )
  showToast(`Moved ${tasks.length} to ${label}`, { label: 'Undo', run: undo })
}

async function deleteWithToast(task: Task) {
  await deleteTask(task.id)
  showToast('Task deleted', { label: 'Undo', run: async () => void (await restoreTask(task.id)) })
}


function PlanRow({ task, sub, children }: { task: Task; sub?: string; children: ReactNode }) {
  const { listsById } = useData()
  const list = task.listId ? listsById.get(task.listId) : undefined
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate text-[15px]">{task.title}</p>
        {(sub || list) && (
          <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
            {sub}
            {list && (
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ backgroundColor: colorHex(list.color) }} />
                {list.name}
              </span>
            )}
          </p>
        )}
      </div>
      <div className="flex gap-1">{children}</div>
    </li>
  )
}

function RowAction({
  label,
  icon,
  onClick,
  danger,
}: {
  label: string
  icon: ReactNode
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={clsx(
        'flex items-center gap-1 rounded-md bg-sunken px-2 py-1 text-xs',
        danger ? 'text-muted hover:text-red-500' : 'text-muted hover:text-text',
      )}
    >
      {icon}
      <span className={clsx(danger && 'sr-only')}>{label}</span>
    </button>
  )
}

function StepTitle({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-muted">{text}</p>
      </div>
      {action}
    </div>
  )
}

function SmallButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
    >
      {children}
    </button>
  )
}

function AllClear({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 rounded-lg bg-sunken px-3 py-2.5 text-sm text-muted">
      <Check className="size-4 text-accent" strokeWidth={2.5} />
      {text}
    </p>
  )
}

function Dots({ count, index }: { count: number; index: number }) {
  return (
    <div className="flex gap-1.5" aria-label={`Step ${index + 1} of ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={clsx('h-1 flex-1 rounded-full transition-colors', i <= index ? 'bg-accent' : 'bg-sunken')}
        />
      ))}
    </div>
  )
}
