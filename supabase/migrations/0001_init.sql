-- Database schema for syncing. Mirrors src/db/types.ts.
-- Paste this whole file into Supabase → SQL Editor → Run, then do the same with 0002_access_and_templates.sql.
--
-- Every table is per-user and protected by row-level security:
-- a signed-in user can only ever read or write their own rows.
--
-- Sync model (see src/sync/engine.ts):
--   * updated_at is the device's own "last edited" time; the newest edit wins.
--   * synced_at is set by the server on every write; devices pull rows with
--     synced_at later than the last time they pulled.

-- ---------- helper: stamp synced_at on every insert/update ----------
create function public.stamp_synced_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.synced_at = clock_timestamp();
  return new;
end;
$$;

-- ---------- tables ----------
create table public.lists (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  color text not null,
  "order" double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default clock_timestamp()
);

create table public.tasks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  notes text not null default '',
  list_id uuid references public.lists (id) on delete set null,
  tags text[] not null default '{}',
  priority smallint not null default 3 check (priority between 1 and 3),
  due_date date,
  due_time time,
  recurrence jsonb,
  estimate_minutes int check (estimate_minutes > 0),
  effort text check (effort in ('easy', 'medium', 'hard')),
  parent_id uuid references public.tasks (id) on delete cascade,
  blocked_by uuid[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'done')),
  completed_at timestamptz,
  deleted_at timestamptz,
  "order" double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default clock_timestamp()
);

-- Append-only history. No update policy is defined, so rows can't be changed.
create table public.task_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  type text not null check (type in ('created', 'edited', 'rescheduled', 'postponed', 'completed', 'reopened', 'deleted', 'restored', 'reviewed')),
  at timestamptz not null,
  data jsonb,
  synced_at timestamptz not null default clock_timestamp()
);

create table public.focus_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  planned_minutes int not null check (planned_minutes > 0),
  started_at timestamptz not null,
  ended_at timestamptz,
  active_seconds int not null default 0,
  pauses int not null default 0,
  outcome text check (outcome in ('completed', 'abandoned')),
  feedback jsonb,
  synced_at timestamptz not null default clock_timestamp()
);

create table public.energy_checkins (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  level smallint not null check (level between 1 and 5),
  at timestamptz not null,
  synced_at timestamptz not null default clock_timestamp()
);

-- ---------- indexes (each device pulls "everything since X") ----------
create index lists_user_synced_idx on public.lists (user_id, synced_at);
create index tasks_user_synced_idx on public.tasks (user_id, synced_at);
create index task_events_user_synced_idx on public.task_events (user_id, synced_at);
create index task_events_task_idx on public.task_events (task_id, at);
create index focus_sessions_user_synced_idx on public.focus_sessions (user_id, synced_at);
create index energy_checkins_user_synced_idx on public.energy_checkins (user_id, synced_at);

-- ---------- synced_at triggers ----------
create trigger lists_synced before insert or update on public.lists
  for each row execute function public.stamp_synced_at();
create trigger tasks_synced before insert or update on public.tasks
  for each row execute function public.stamp_synced_at();
create trigger task_events_synced before insert or update on public.task_events
  for each row execute function public.stamp_synced_at();
create trigger focus_sessions_synced before insert or update on public.focus_sessions
  for each row execute function public.stamp_synced_at();
create trigger energy_checkins_synced before insert or update on public.energy_checkins
  for each row execute function public.stamp_synced_at();

-- ---------- row-level security ----------
alter table public.lists enable row level security;
alter table public.tasks enable row level security;
alter table public.task_events enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.energy_checkins enable row level security;

create policy "own lists" on public.lists
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own tasks" on public.tasks
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own focus sessions" on public.focus_sessions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own energy checkins" on public.energy_checkins
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "read own events" on public.task_events
  for select to authenticated using (user_id = (select auth.uid()));
create policy "add own events" on public.task_events
  for insert to authenticated with check (user_id = (select auth.uid()));
-- Lets "undo" of a just-completed repeating task remove the events it created.
create policy "remove own events" on public.task_events
  for delete to authenticated using (user_id = (select auth.uid()));
