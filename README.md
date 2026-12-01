# Todo App

A personal to-do web app that keeps you organized: fast capture, a simple daily routine, and insights from how you actually work. Free to run, works on desktop and phone.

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

## Project layout

```
src/
  components/   Layout (sidebar + phone tab bar), shared UI
  pages/        One file per screen
  db/           Local database (IndexedDB via Dexie); every task change records history
  lib/          Theme, dates, ids
supabase/
  migrations/   Database schema for when accounts and sync are added
docs/PLAN.md    Product plan
```
