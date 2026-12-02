import type { Task } from '../db/types'

/** Built-in breakdowns for common kinds of tasks. Every step can be edited before saving. */
export interface StarterTemplate {
  id: string
  name: string
  /** Words in a task's title that suggest this template. */
  match: RegExp
  steps: string[]
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'exam',
    name: 'Study for an exam',
    match: /\b(exams?|tests?|midterms?|finals?|quiz(zes)?|study|studying)\b/i,
    steps: [
      'List the topics that will be covered',
      'Gather notes, slides and past papers',
      'Review the hardest topic first',
      'Do practice questions',
      'Go over mistakes and weak spots',
      'Quick final review the day before',
    ],
  },
  {
    id: 'paper',
    name: 'Write a paper',
    match: /\b(essays?|papers?|reports?|thesis|article|write|writing|draft)\b/i,
    steps: [
      'Re-read the assignment and requirements',
      'Research and collect sources',
      'Write an outline',
      'Write the first draft',
      'Revise and edit',
      'Check citations and formatting',
      'Submit',
    ],
  },
  {
    id: 'project',
    name: 'Project',
    match: /\b(project|build|launch|app|website|presentation)\b/i,
    steps: [
      'Decide what "done" looks like',
      'List the main pieces of work',
      'Do the first small piece',
      'Check progress and adjust the plan',
      'Finish the remaining pieces',
      'Review and wrap up',
    ],
  },
  {
    id: 'trip',
    name: 'Plan a trip',
    match: /\b(trip|travel|vacation|flights?|holiday|getaway)\b/i,
    steps: [
      'Pick dates and a budget',
      'Book transport',
      'Book a place to stay',
      'Plan things to do',
      'Make a packing list',
      'Pack',
    ],
  },
  {
    id: 'move',
    name: 'Move',
    match: /\b(moving|move out|move in|apartment|new place|lease)\b/i,
    steps: [
      'Set the moving date',
      'Declutter and donate',
      'Get boxes and packing supplies',
      'Book movers or a van',
      'Update your address and utilities',
      'Pack room by room',
      'Clean the old place',
    ],
  },
  {
    id: 'job',
    name: 'Job application',
    match: /\b(jobs?|apply|application|internship|resume|cv|cover letter)\b/i,
    steps: [
      'Read the job description closely',
      'Tailor your resume to the role',
      'Write the cover letter',
      'Ask someone to look it over',
      'Submit the application',
      'Follow up in a week',
    ],
  },
]

export function suggestTemplate(title: string): StarterTemplate | null {
  return STARTER_TEMPLATES.find((t) => t.match.test(title)) ?? null
}

export const BREAKDOWN_POSTPONES = 3
export const BREAKDOWN_MINUTES = 120

/**
 * Whether to gently suggest breaking a task down: it keeps getting pushed back,
 * or it's estimated at over 2 hours, and it has no steps yet.
 */
export function breakdownReason(task: Task, postponed: number, subtaskCount: number): string | null {
  if (task.parentId || task.status !== 'open' || subtaskCount > 0) return null
  if (postponed >= BREAKDOWN_POSTPONES) return `Postponed ${postponed} times. Smaller steps are easier to start.`
  if (task.estimateMinutes && task.estimateMinutes > BREAKDOWN_MINUTES) {
    return 'Over 2 hours. Smaller steps are easier to start.'
  }
  return null
}

/** Pasted text → one step per line, without bullets or numbering. */
export function splitSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)]|\[[ x]?\])\s*/i, '').trim())
    .filter(Boolean)
}
