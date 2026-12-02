# Todo App — Plan

A web to-do app (works great on phones too) that keeps you organized and gets smarter the more you use it.

It combines two ideas:
1. **A daily driver** — capturing a task takes 2 seconds, and a simple daily loop keeps the list from rotting.
2. **A personal productivity layer** — the app records what you actually do and turns it into grounded, explainable suggestions (focus length, priorities, weekly review).

**The core loop:** Capture → Sort → Plan today → Do → Review

### Ground rules
- **Fast first.** Adding a task must never feel like filling out a form. Every extra field (estimate, effort, category) is optional, has a sensible default, and the app suggests values from your history.
- **100% free to run.** No paid services, no API bills. Everything runs on free tiers.
- **Smart without paid AI.** Metrics, rankings, schedules, explanations and summaries are all produced by normal code and well-written templates. A paid or free-tier AI model is an optional add-on, off by default, and the app is fully usable without it.
- **You're in control.** Suggestions are optional. Nothing is moved, deleted or rewritten without you confirming. Every suggestion shows why.
- **Honest about data.** Insights based on little data are labelled "early" with a confidence level. New users get defaults, not fake insights.
- **Calm and polished.** Satisfying, never tacky. No mascots, points or levels.

---

## Features

### 1. Capture
| Feature | How it works |
|---|---|
| **Quick add** | Press `N` (or tap `+` on mobile) from any screen, type, Enter. |
| **Plain-language input** | `call mom fri 6pm #family !1 @personal ~30m` → title, due date/time, tag, priority, list, estimate. Recognized parts highlight as you type. |
| **Brain dump** | Paste or type many lines; each becomes a task in the Inbox. |
| **Inbox** | Anything without a list or date lands here, sorted later. |

**Cheat sheet:** dates `today`, `tomorrow`, `fri`, `next week`, `dec 12`, `in 3 days` · time `6pm` · recurring `every mon`, `every 2 weeks` · priority `!1` `!2` `!3` · tag `#errands` · list `@school` · estimate `~30m` `~2h` · effort `*easy` `*hard`

### 2. Sort
- **Lists** (School, Work, Personal…) with colors; **tags** that cut across lists. Lists double as the task "category" used by analytics.
- **Inbox sorting:** one task at a time → date, list, or delete. Keyboard shortcuts.
- **Old-task check-in:** untouched 14+ days → "Still want this?" Keep / Snooze / Delete.

### 3. Plan today
- **Morning plan** (first open each day, skippable, ~30 sec):
  1. Yesterday's unfinished → today / reschedule / drop
  2. Due today → confirm
  3. Inbox count → sort now or later
  4. "Anything else on your mind?" → brain dump
  5. Optional energy check-in (very low → very high), one tap
- **Today view:** today + overdue, ordered by **smart priority** (see §7) with your manual order respected.
- **Upcoming view:** next 7 days grouped by day.

### 4. Do
- **Satisfying checkoff:** smooth animation, slides into **Done today**. Optional soft sound.
- **Subtasks** with parent progress (`2/5`). Each subtask can have its own date, estimate and priority.
- **Recurring tasks** — completing one creates the next.
- **Undo** toast on every complete/delete.

### 5. Focus mode
- Pick a task → full-screen timer with the task, pause and end controls.
- Suggested session length (default 25 min until the app learns — see §8).
- Optional 3-tap feedback at the end: focus level, too short / right / too long, made progress?
- Every session is recorded; this is the main source of "how long things really take."

### 6. Task breakdown
- On any big task: **"Break it down"** opens a fast step editor — type one step per line, Enter adds the next.
- **Starter templates** for common task types (study for exam, write a paper, project, trip, move, job application) prefill sensible steps you can edit. You can save your own breakdowns as templates.
- Nudge: tasks postponed 3+ times or estimated over 2h get a gentle "Want to break this down?"
- You edit, remove or reorder steps, then **Save**. Nothing is created without confirming.
- *Optional AI add-on (later):* if you ever connect an AI provider, it can draft the steps instead of a template.

### 7. Smart prioritization
- A **transparent scoring formula** in code ranks tasks using: deadline proximity / overdue, your priority, effort and estimate vs. time left today, whether it's blocked by another task, and how often it's been postponed.
- Each task can show **"Why is this first?"** — the factors behind its score, in plain words.
- Drag to override; your order wins. Recalculated when deadlines approach or tasks are postponed.

### 8. Insights
- **Overview:** created vs. completed, completion rate, on-time vs. late, overdue, postponed, focus hours, weekly trend.
- **Patterns** (only with enough data, labelled with confidence):
  - Most productive days and times of day
  - Estimate vs. actual focus time, by list
  - Procrastination: tasks postponed 3+ times, tasks left unfinished
  - Focus sessions completed vs. abandoned by length
- **Adaptive focus length:** median of recent successful sessions for that list, capped, always overridable.
- Short plain-language explanations next to charts, built from templates filled with your calculated numbers (e.g. "School tasks took 40% longer than you estimated across 12 sessions").

### 9. Weekly review
- Sunday (or whenever you choose): a walkthrough of the week.
  - Numbers first: completed, unfinished, overdue, postponed, focus time, change from last week.
  - Written summary: what went well, what got stuck, 2–3 realistic suggestions. Generated by rules (e.g. "3 tasks postponed 3+ times → suggest breaking them down") and sentence templates, so it always reflects your real data.
  - Plan next week: accept / reject / edit each suggestion; push or drop leftovers.

### 10. Energy-aware planning (last, optional)
- Tasks have an effort level (easy / medium / hard; suggested from keywords and the list's history, always editable).
- Onboarding asks when you usually work best; daily check-ins and focus results refine it.
- "Plan my day" suggests putting hard tasks in your strong hours and easy ones in weak hours. Never overrides deadlines. Never claims to measure "real" energy.

### Look & feel: "Daylight + Aurora"
- **The sky follows the time of day.** Each page has a sky header with a sun that moves across it: peach in the morning, blue at midday, gold in the afternoon, violet at dusk. After 8 PM it turns into the **Aurora** night theme: a crescent moon, stars, and soft glowing colors behind your tasks.
- The accent color (checkboxes, buttons, highlights) changes with the sky.
- Large serif dates (Instrument Serif, bundled so it works offline) with clean sans-serif text.
- Tasks are soft cards with rounded-square checkboxes. Priority is a word tag ("Must", "Should"), not a colored ring.
- Desktop: a slim dark icon rail instead of a sidebar, plus an "Up next" side panel on Today. Phone: a floating dock with a center + button.
- Settings → Appearance: Follow the sky (default), System, Light, or Dark.
- Keyboard shortcuts for everything on desktop.
- Clear empty states for new users.

---

## Screens & navigation

| Desktop sidebar / mobile tab | Contents |
|---|---|
| **Today** | Morning plan, today's tasks (smart order), Done today, energy check-in |
| **Inbox** | Unsorted tasks, sort mode |
| **Upcoming** | Next 7 days |
| **Lists** | Your lists and tags |
| **Focus** | Timer, session history |
| **Insights** | Charts, patterns, weekly review |

**Desktop**
```
┌───────────────┬──────────────────────────────────────┐
│  Today    5   │  Today · Tue Dec 1         ⚡ Energy  │
│  Inbox    3   │                                      │
│  Upcoming     │  ○ Finish lab report     School  2pm │
│  Focus        │  ○ Call mom              #family 6pm │
│  Insights     │  ○ Gym                   ↻ daily     │
│               │                                      │
│  LISTS        │  ▸ Done today (3)                    │
│  ● School     │                                      │
│  ● Work       │                                      │
│  ● Personal   │                          [ + Add  N ]│
└───────────────┴──────────────────────────────────────┘
```

**Mobile**
```
┌─────────────────────────┐
│ Today · Tue Dec 1       │
│ ○ Finish lab report 2pm │  ← swipe right: complete
│ ○ Call mom          6pm │  ← swipe left: snooze
│ ○ Gym           ↻ daily │
│ ▸ Done today (3)        │
│                     (+) │
├─────────────────────────┤
│ Today Inbox Upcoming Focus More │
└─────────────────────────┘
```

---

## Mobile support
- One responsive layout: sidebar on desktop, bottom tab bar on phones.
- Big tap targets, swipe gestures, floating `+`.
- **Installable (PWA):** add to Home Screen, opens full-screen, works offline and syncs when back online.
- Tested at phone size (~390px) and desktop size throughout, plus on a real phone.

---

## Tech stack

| Piece | Choice | Why |
|---|---|---|
| Frontend | React + TypeScript + Vite | Popular, fast, type-safe |
| Styling | Tailwind CSS | Consistent design, easy dark mode |
| Backend | **Supabase** | Accounts, Postgres database, row-level security, and Edge Functions in one service; free tier |
| Offline cache | Dexie (IndexedDB) | App works offline; changes sync to Supabase when online |
| Date parsing | Own parser (`src/lib/parse.ts`) | Understands "next fri 6pm"; predictable rules, fully tested, no extra download |
| Charts | Recharts | Simple React charts for Insights |
| Animations | Framer Motion | Checkoffs, swipes |
| PWA | vite-plugin-pwa | Home screen install + offline |
| "Smart" text | TypeScript rules + sentence templates | Free, instant, works offline, never makes things up |
| Tests | Vitest + Playwright | Unit tests for parser, scoring and metrics; browser tests at desktop and phone size |
| Hosting | Vercel (frontend) + Supabase | Free tiers, deploy from GitHub |

### Cost: $0
| Service | Free tier | Notes |
|---|---|---|
| Supabase | 500 MB database, 50k monthly users | Far more than one person needs. Free projects pause after 7 days with no activity; daily use keeps it awake, and a paused project is restored with one click (no data lost). |
| Vercel | Hobby plan | Free `*.vercel.app` web address. A custom domain would cost money, so we skip it. |
| GitHub | Public repo | Free |
| AI | None by default | No API key, no bill |

### Optional AI add-on (not planned, only if you ever want it)
The text features are built behind one small interface, so an AI provider could be plugged in later without rewriting anything. Free-tier options exist but come with daily limits, and some free tiers may use your data to train their models. Paid options (like the Claude API) cost cents per request. The app never needs one.

---

## Data model (Postgres in Supabase)

Every table has `user_id`, and row-level security ensures you only ever see your own rows.

| Table | Purpose |
|---|---|
| `profiles` | Settings, timezone, onboarding answers (best time of day, default focus length) |
| `lists` | Name, color, order |
| `tasks` | Title, notes, list, tags, priority, due date/time, recurrence, estimate, effort, parent task, blocked-by, status, order |
| `task_events` | **History log:** created, edited, rescheduled (old → new date), postponed, started, completed, reopened, deleted |
| `focus_sessions` | Task, planned/actual minutes, start/end, pauses, outcome (completed/abandoned), optional feedback |
| `energy_checkins` | Level + timestamp |
| `productivity_profile` | Learned values with sample size and confidence (best hours, focus length per list, estimate accuracy) |
| `recommendations` | Suggestion text, evidence, accepted/rejected |
| `weekly_reviews` | Week's numbers + generated summary |

**Why `task_events` matters:** without a history, the app can't know how often a task was postponed or how long it sat. It is recorded from day one, even before Insights exists, so data is already building up.

**Time honesty:** "actual time spent" only comes from focus sessions. Tasks completed without a timer are never given a made-up duration.

---

## Privacy
- Settings page shows what's tracked, with switches to turn off energy check-ins, focus feedback and analytics.
- Export everything as JSON. Delete all data with one button.
- No third-party AI: your tasks never leave your own database.

---

## Build order

Each stage ends with something usable, and is tested before moving on.

| # | Stage | What you get |
|---|---|---|
| 1 | **Foundation** | Project setup, Supabase accounts and database, responsive layout (sidebar + bottom tabs), dark mode, event history recording |
| 2 | **Core tasks** | Add/edit/complete/delete/undo, Inbox, Today, lists, tags, subtasks, recurring tasks |
| 3 | **Fast capture** | Quick add, plain-language parsing, brain dump |
| 4 | **Daily loop** | Morning plan, Upcoming, Done today, old-task check-in, evening wrap-up |
| 5 | **Mobile & offline** | Swipe gestures, PWA install, offline sync, real-phone testing |
| 6 | **Focus mode** | Timer, session recording, feedback |
| 7 | **Task breakdown** | Step editor, starter templates, save-your-own templates, breakdown nudges |
| 8 | **Weekly review** | Metrics, rule-based summary and suggestions, plan next week |
| 9 | **Insights** | Charts, patterns with confidence, adaptive focus length |
| 10 | **Smart prioritization** | Scoring formula, "why is this first?", manual override |
| 11 | **Energy-aware planning** | Effort levels, check-in trends, "plan my day" |
| 12 | **Polish** | Accessibility, loading/error states, privacy controls, performance |

**Status (Dec 2026):** all 12 stages are built. Notes on what shipped differently from the plan above:
- Settings (best time of day, review day, focus options) are stored per device rather than in a `profiles` table.
- Learned values (focus length, energy profile, patterns) are calculated on the fly from history, so there are no `productivity_profile`, `recommendations` or `weekly_reviews` tables. Weekly review suggestions turn into real actions (break down, review old tasks, sort Inbox, focus) instead of being stored.
- Charts are small built-in bar charts instead of Recharts, to keep the app light and offline-friendly.
- Saved breakdown templates sync through a `templates` table.

Stages 1–5 make a great everyday app on their own. You'll start using it after stage 4 or 5, so by stage 9 there's real data for Insights.

---

## What you'll need to set up
- A free **Supabase** account (sign up at supabase.com, create a project on the Free plan, then share the project URL and anon key). No credit card needed.
- A free **Vercel** account to put the app online (can be done any time). No credit card needed.

---

## Later ideas
- Browser / phone notifications and reminders
- Voice add
- Calendar view and Google Calendar import (helps energy-aware planning avoid conflicts)
- Goals: link tasks to bigger goals and track progress
- Task dependencies shown visually
- Drag tasks onto days in Upcoming
