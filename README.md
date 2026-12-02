# Todo App

A personal to-do web app that keeps you organized: fast capture, a simple daily routine, and insights from how you actually work. Free to run, works on desktop and phone.

**Live app:** https://andrew126111.github.io/todo-app/ (install it from your phone's browser: Share → Add to Home Screen on iPhone, or the install prompt on Android).

See [docs/PLAN.md](docs/PLAN.md) for the full plan and build order.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173. To try it on your phone, connect to the same Wi-Fi and open the "Network" address Vite prints.

## Other commands

| Command | What it does |
|---|---|
| `npm test` | Run the tests |
| `npm run typecheck` | Check TypeScript types |
| `npm run lint` | Lint the code |
| `npm run build` | Production build into `dist/` |
| `npm run icons` | Regenerate app icons from `public/logo.svg` |

Every push to `main` runs the tests and redeploys the live app (see `.github/workflows/deploy.yml`).

## Sync setup (one time)

Syncing between devices uses a free Supabase project. In its SQL Editor, run
`supabase/migrations/0001_init.sql`, then `0002_access_and_templates.sql`, once each.
Put the project URL and publishable key in `.env.local` (see `.env.example`) and in the
repo's GitHub Actions variables `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

## Project layout

```
src/
  components/   Layout (icon rail + phone dock), dialogs, focus timer, shared UI
  pages/        One file per screen
  db/           Local database (IndexedDB via Dexie); every task change records history
  sync/         Background sync with Supabase
  lib/          Rules behind the "smart" features, all plain code with tests:
                parse (plain-language input), priority (smart order), energy (plan my day),
                focusLength, templates, weekly (weekly review), insights
supabase/
  migrations/   Database schema; run each file once in the Supabase SQL Editor
docs/PLAN.md    Product plan
```
