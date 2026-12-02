-- Lets signed-in users reach the tables through the API.
-- Newer Supabase projects don't grant this automatically.
-- Row-level security (0001) still limits each user to their own rows.
-- Signed-out visitors (the "anon" role) get no access at all.

grant select, insert, update, delete on public.lists to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.focus_sessions to authenticated;
grant select, insert, update, delete on public.energy_checkins to authenticated;
-- History is never edited, only added or removed.
grant select, insert, delete on public.task_events to authenticated;
