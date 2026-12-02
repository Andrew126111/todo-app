import clsx from 'clsx'
import { ArrowDown, ArrowLeft, ArrowUp, Bookmark, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { deleteTemplate, saveTemplate } from '../db/focus'
import { addSubtasks } from '../db/tasks'
import type { Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { STARTER_TEMPLATES, splitSteps, suggestTemplate } from '../lib/templates'
import { showToast } from '../lib/toast'

/**
 * "Break it down": type one step per line (Enter adds the next), or start from a template.
 * Nothing is created until you press Add.
 */
export function BreakDown({ task, onDone }: { task: Task; onDone: () => void }) {
  const { templates } = useData()
  const suggested = suggestTemplate(task.title)
  const [steps, setSteps] = useState<string[]>([''])
  // Step to put the cursor in after the next render.
  const focusNext = useRef<number | null>(0)
  const setFocusIndex = (i: number) => {
    focusNext.current = i
  }
  const [saveAs, setSaveAs] = useState(false)
  const [templateName, setTemplateName] = useState(task.title)
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const filled = steps.map((s) => s.trim()).filter(Boolean)

  // Move the cursor to the step that was just added or removed.
  useEffect(() => {
    if (focusNext.current === null) return
    inputs.current[focusNext.current]?.focus()
    focusNext.current = null
  })

  const update = (i: number, value: string) => setSteps(steps.map((s, j) => (j === i ? value : s)))

  function applyTemplate(list: string[]) {
    setSteps([...list, ''])
    setFocusIndex(list.length)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>, i: number) {
    if (e.key === 'Enter') {
      e.preventDefault()
      const next = [...steps]
      next.splice(i + 1, 0, '')
      setSteps(next)
      setFocusIndex(i + 1)
    } else if (e.key === 'Backspace' && steps[i] === '' && steps.length > 1) {
      e.preventDefault()
      setSteps(steps.filter((_, j) => j !== i))
      setFocusIndex(Math.max(0, i - 1))
    } else if (e.key === 'ArrowUp' && e.altKey) {
      e.preventDefault()
      move(i, -1)
    } else if (e.key === 'ArrowDown' && e.altKey) {
      e.preventDefault()
      move(i, 1)
    }
  }

  function onPaste(e: React.ClipboardEvent<HTMLInputElement>, i: number) {
    const lines = splitSteps(e.clipboardData.getData('text'))
    if (lines.length < 2) return
    e.preventDefault()
    const next = [...steps]
    next.splice(i, steps[i] ? 0 : 1, ...lines)
    setSteps(next)
    setFocusIndex(i + lines.length - 1)
  }

  function move(i: number, by: -1 | 1) {
    const j = i + by
    if (j < 0 || j >= steps.length) return
    const next = [...steps]
    ;[next[i], next[j]] = [next[j], next[i]]
    setSteps(next)
    setFocusIndex(j)
  }

  async function save() {
    if (!filled.length) return
    await addSubtasks(task.id, filled)
    if (saveAs && templateName.trim()) await saveTemplate(templateName, filled)
    showToast(`Added ${filled.length} ${filled.length === 1 ? 'step' : 'steps'}${saveAs ? ' · template saved' : ''}`)
    onDone()
  }

  const starters = suggested ? [suggested, ...STARTER_TEMPLATES.filter((t) => t !== suggested)] : STARTER_TEMPLATES

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-surface px-3 pt-4 pb-2">
        <button
          type="button"
          onClick={onDone}
          aria-label="Back to task"
          className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-text"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">Break it down</h2>
          <p className="truncate text-sm text-muted">{task.title}</p>
        </div>
      </div>

      <div className="px-5 pb-2">
        <p className="mt-2 mb-2 text-xs font-medium text-muted">Start from a template</p>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {templates.map((t) => (
            <span key={t.id} className="flex shrink-0 items-center rounded-lg bg-sunken text-sm">
              <button type="button" onClick={() => applyTemplate(t.steps)} className="flex items-center gap-1.5 py-1.5 pl-2.5">
                <Bookmark className="size-3.5 text-accent" />
                {t.name}
              </button>
              <button
                type="button"
                aria-label={`Delete template ${t.name}`}
                onClick={() => {
                  void deleteTemplate(t.id)
                  showToast(`Deleted template “${t.name}”`)
                }}
                className="px-1.5 py-1.5 text-faint hover:text-red-500"
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          {starters.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTemplate(t.steps)}
              className={clsx(
                'flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm',
                t === suggested ? 'bg-accent-soft font-medium text-accent' : 'bg-sunken text-muted hover:text-text',
              )}
            >
              {t === suggested && <Sparkles className="size-3.5" />}
              {t.name}
            </button>
          ))}
        </div>

        <p className="mt-5 mb-1 text-xs font-medium text-muted">
          Steps <span className="font-normal text-faint">· Enter adds the next one</span>
        </p>
        <ol className="flex flex-col">
          {steps.map((step, i) => (
            <li key={i} className="group flex items-center gap-2 border-b border-line py-1">
              <span className="w-5 shrink-0 text-right text-xs text-faint tabular-nums">{i + 1}</span>
              <input
                ref={(el) => {
                  inputs.current[i] = el
                }}
                data-autofocus={i === 0 ? true : undefined}
                value={step}
                onChange={(e) => update(i, e.target.value)}
                onKeyDown={(e) => onKeyDown(e, i)}
                onPaste={(e) => onPaste(e, i)}
                placeholder={i === 0 ? 'First small step' : 'Next step'}
                aria-label={`Step ${i + 1}`}
                enterKeyHint="next"
                className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] outline-none placeholder:text-faint"
              />
              <span className="flex shrink-0 opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                <IconButton label={`Move step ${i + 1} up`} onClick={() => move(i, -1)} disabled={i === 0}>
                  <ArrowUp className="size-3.5" />
                </IconButton>
                <IconButton label={`Move step ${i + 1} down`} onClick={() => move(i, 1)} disabled={i === steps.length - 1}>
                  <ArrowDown className="size-3.5" />
                </IconButton>
                <IconButton
                  label={`Remove step ${i + 1}`}
                  onClick={() => setSteps(steps.length > 1 ? steps.filter((_, j) => j !== i) : [''])}
                >
                  <X className="size-3.5" />
                </IconButton>
              </span>
            </li>
          ))}
        </ol>

        <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={saveAs}
            onChange={(e) => setSaveAs(e.target.checked)}
            className="size-4 accent-[var(--app-accent)]"
          />
          Save these steps as a template
        </label>
        {saveAs && (
          <input
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            aria-label="Template name"
            placeholder="Template name"
            className="mt-2 w-full rounded-lg bg-sunken px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent/40"
          />
        )}
      </div>

      <div className="sticky bottom-0 mt-4 flex items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3">
        <button type="button" onClick={onDone} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!filled.length || (saveAs && !templateName.trim())}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text disabled:opacity-40"
        >
          Add {filled.length || ''} {filled.length === 1 ? 'step' : 'steps'}
        </button>
      </div>
    </div>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="rounded-md p-1.5 text-faint hover:bg-sunken hover:text-text disabled:opacity-30"
    >
      {children}
    </button>
  )
}
