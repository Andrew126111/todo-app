import { X } from 'lucide-react'
import { useState } from 'react'
import { normalizeTag } from '../lib/tags'

export function TagInput({
  tags,
  suggestions,
  onChange,
}: {
  tags: string[]
  suggestions: string[]
  onChange: (tags: string[]) => void
}) {
  const [draft, setDraft] = useState('')

  function add(raw: string) {
    const tag = normalizeTag(raw)
    setDraft('')
    if (tag && !tags.includes(tag)) onChange([...tags, tag])
  }

  const unused = suggestions.filter((s) => !tags.includes(s))

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="flex items-center gap-1 rounded-full bg-accent-soft py-0.5 pr-1 pl-2.5 text-sm text-accent"
        >
          #{tag}
          <button
            type="button"
            aria-label={`Remove tag ${tag}`}
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            className="rounded-full p-0.5 hover:bg-accent/15"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        list="tag-suggestions"
        onChange={(e) => {
          const value = e.target.value
          if (value.endsWith(',') || value.endsWith(' ')) add(value.slice(0, -1))
          else setDraft(value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add(draft)
          } else if (e.key === 'Backspace' && !draft && tags.length) {
            onChange(tags.slice(0, -1))
          }
        }}
        onBlur={() => draft && add(draft)}
        placeholder={tags.length ? '' : 'Add tags'}
        aria-label="Add tag"
        className="min-w-24 flex-1 bg-transparent py-0.5 text-sm outline-none placeholder:text-faint"
      />
      <datalist id="tag-suggestions">
        {unused.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  )
}
