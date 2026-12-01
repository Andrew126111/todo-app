import { useLocation } from 'react-router'
import type { NewTask } from '../db/tasks'
import { useToday } from '../lib/useToday'

/**
 * Defaults for a new task based on the screen you're on:
 * on Today it's due today, on a list it goes in that list, on a tag page it gets that tag.
 */
export function useViewDefaults(): Omit<NewTask, 'title'> {
  const { pathname } = useLocation()
  const today = useToday()
  if (pathname.startsWith('/today')) return { dueDate: today }
  const list = pathname.match(/^\/lists\/([^/]+)/)
  if (list) return { listId: list[1] }
  const tag = pathname.match(/^\/tags\/([^/]+)/)
  if (tag) return { tags: [decodeURIComponent(tag[1])] }
  return {}
}
