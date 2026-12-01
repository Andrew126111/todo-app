-- Initial schema. Mirrors src/db/types.ts.
-- Every table is per-user and protected by row-level security:
-- a signed-in user can only ever read or write their own rows.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  timezone text not null default 'UTC',
  best_time_of_day text check (best_time_of_day in ('morning', 'afternoon', 'evening', 'late_night', 'varies')),
  default_focus_minutes int not null default 25 check (default_focus_minutes between 5 and 180),
  tracking_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lists (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  color text not null,
  "order" double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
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
  updated_at timestamptz not null default now()
);

-- Append-only history. No update/delete policies are defined, so rows can't be changed.
create table public.task_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  type text not null check (type in ('created', 'edited', 'rescheduled', 'postponed', 'completed', 'reopened', 'deleted', 'restored', 'reviewed')),
  at timestamptz not null,
  data jsonb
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
  feedback jsonb
);

create table public.energy_checkins (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  level smallint not null check (level between 1 and 5),
  at timestamptz not null
);

create index tasks_user_updated_idx on public.tasks (user_id, updated_at);
create index tasks_user_due_idx on public.tasks (user_id, due_date) where deleted_at is null;
create index lists_user_updated_idx on public.lists (user_id, updated_at);
create index task_events_user_at_idx on public.task_events (user_id, at);
create index task_events_task_idx on public.task_events (task_id, at);
create index focus_sessions_user_started_idx on public.focus_sessions (user_id, started_at);
create index energy_checkins_user_at_idx on public.energy_checkins (user_id, at);

-- Row-level security
alter table public.profiles enable row level security;
alter table public.lists enable row level security;
alter table public.tasks enable row level security;
alter table public.task_events enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.energy_checkins enable row level security;

create policy "own profile" on public.profiles
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own lists" on public.lists
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own tasks" on public.tasks
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own focus sessions" on public.focus_sessions
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own energy checkins" on public.energy_checkins
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "read own events" on public.task_events
  for select using (user_id = (select auth.uid()));
create policy "insert own events" on public.task_events
  for insert with check (user_id = (select auth.uid()));

-- Keep updated_at current on every change.
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger lists_updated_at before update on public.lists
  for each row execute function public.set_updated_at();
create trigger tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();
