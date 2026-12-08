-- Saved trips: one row per plan a signed-in user keeps.
-- Row Level Security: each user sees and changes only their own trips.

create table if not exists public.trips (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  destination text not null check (char_length(destination) between 1 and 200),
  start_date  date,
  days        int  check (days between 1 and 30),
  score       int  check (score between 0 and 100),
  request     jsonb not null,
  result      jsonb not null,
  created_at  timestamptz not null default now()
);

create index if not exists trips_user_created_idx on public.trips (user_id, created_at desc);

alter table public.trips enable row level security;

drop policy if exists "trips: read own"   on public.trips;
drop policy if exists "trips: insert own" on public.trips;
drop policy if exists "trips: update own" on public.trips;
drop policy if exists "trips: delete own" on public.trips;

create policy "trips: read own"   on public.trips for select to authenticated using ((select auth.uid()) = user_id);
create policy "trips: insert own" on public.trips for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "trips: update own" on public.trips for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "trips: delete own" on public.trips for delete to authenticated using ((select auth.uid()) = user_id);

-- New tables are not exposed to the API automatically in this project, so grant explicitly.
revoke all on public.trips from anon;
grant select, insert, update, delete on public.trips to authenticated;
