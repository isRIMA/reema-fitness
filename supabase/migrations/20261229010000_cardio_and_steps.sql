-- Cardio logs and daily steps for the single-user app.
-- Run after 20261228000000_init.sql, 20261228010000_workout_flow.sql,
-- and 20261229000000_single_user.sql.

alter table public.profiles
  add column if not exists steps_goal integer not null default 8000
  check (steps_goal > 0);

create table if not exists public.cardio_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  cardio_type text not null check (
    cardio_type in (
      'walking',
      'brisk_walking',
      'running',
      'cycling',
      'elliptical',
      'stairs',
      'swimming',
      'other'
    )
  ),
  custom_name text,
  duration_minutes numeric(6, 1) not null check (duration_minutes > 0),
  distance_km numeric(6, 2) check (distance_km is null or distance_km >= 0),
  calories_burned numeric(7, 1) check (calories_burned is null or calories_burned >= 0),
  incline_or_speed text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    cardio_type <> 'other'
    or (custom_name is not null and length(trim(custom_name)) > 0)
  )
);

create index if not exists cardio_logs_user_date_idx
  on public.cardio_logs (user_id, logged_on desc);

create table if not exists public.daily_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  step_date date not null,
  steps integer not null check (steps >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, step_date)
);

create index if not exists daily_steps_user_date_idx
  on public.daily_steps (user_id, step_date desc);

drop trigger if exists cardio_logs_updated_at on public.cardio_logs;
create trigger cardio_logs_updated_at before update on public.cardio_logs
  for each row execute function public.set_updated_at();

drop trigger if exists daily_steps_updated_at on public.daily_steps;
create trigger daily_steps_updated_at before update on public.daily_steps
  for each row execute function public.set_updated_at();

alter table public.cardio_logs enable row level security;
alter table public.daily_steps enable row level security;

drop policy if exists cardio_logs_single_user on public.cardio_logs;
drop policy if exists daily_steps_single_user on public.daily_steps;

create policy cardio_logs_single_user on public.cardio_logs
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy daily_steps_single_user on public.daily_steps
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

grant select, insert, update, delete on public.cardio_logs to anon, authenticated;
grant select, insert, update, delete on public.daily_steps to anon, authenticated;
