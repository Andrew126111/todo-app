-- Run once, after 0001_init.sql. Safe to run again (also after it's been updated).
--
-- 1. Lets signed-in users reach the tables through the API.
--    Newer Supabase projects don't grant this automatically.
--    Row-level security still limits each user to their own rows,
--    and signed-out visitors (the "anon" role) get no access at all.
-- 2. Adds the table for saved task-breakdown templates.
-- 3. Adds sections inside lists (e.g. one per course), and a task's section.

-- ---------- templates ----------
create table if not exists public.templates (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  steps text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default clock_timestamp()
);

create or replace trigger templates_synced before insert or update on public.templates
  for each row execute function public.stamp_synced_at();

create index if not exists templates_user_synced on public.templates (user_id, synced_at);

alter table public.templates enable row level security;

drop policy if exists "own templates" on public.templates;
create policy "own templates" on public.templates
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- sections ----------
create table if not exists public.sections (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  list_id uuid not null references public.lists (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  "order" double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default clock_timestamp()
);

create or replace trigger sections_synced before insert or update on public.sections
  for each row execute function public.stamp_synced_at();

create index if not exists sections_user_synced on public.sections (user_id, synced_at);

alter table public.sections enable row level security;

drop policy if exists "own sections" on public.sections;
create policy "own sections" on public.sections
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.tasks
  add column if not exists section_id uuid references public.sections (id) on delete set null;

-- ---------- API access for signed-in users ----------
grant select, insert, update, delete on public.lists to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.focus_sessions to authenticated;
grant select, insert, update, delete on public.energy_checkins to authenticated;
grant select, insert, update, delete on public.templates to authenticated;
grant select, insert, update, delete on public.sections to authenticated;
-- History is never edited, only added or removed.
grant select, insert, delete on public.task_events to authenticated;
