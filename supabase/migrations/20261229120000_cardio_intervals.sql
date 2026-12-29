-- Treadmill interval rounds for cardio logs.
-- Run after 20261229010000_cardio_and_steps.sql.

alter table public.cardio_logs
  drop constraint if exists cardio_logs_cardio_type_check;

alter table public.cardio_logs
  add constraint cardio_logs_cardio_type_check check (
    cardio_type in (
      'treadmill_intervals',
      'walking',
      'brisk_walking',
      'running',
      'cycling',
      'elliptical',
      'stairs',
      'swimming',
      'other'
    )
  );

alter table public.cardio_logs
  alter column duration_minutes type numeric(8, 2);

create table if not exists public.cardio_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  cardio_log_id uuid not null references public.cardio_logs (id) on delete cascade,
  sort_order integer not null check (sort_order >= 0),
  kind text not null check (kind in ('fast', 'slow')),
  duration_minutes numeric(8, 2) not null check (duration_minutes > 0),
  speed_kmh numeric(6, 2) not null check (speed_kmh > 0),
  incline text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cardio_log_id, sort_order)
);

create index if not exists cardio_rounds_log_idx
  on public.cardio_rounds (cardio_log_id, sort_order);

drop trigger if exists cardio_rounds_updated_at on public.cardio_rounds;
create trigger cardio_rounds_updated_at before update on public.cardio_rounds
  for each row execute function public.set_updated_at();

alter table public.cardio_rounds enable row level security;

drop policy if exists cardio_rounds_single_user on public.cardio_rounds;

create policy cardio_rounds_single_user on public.cardio_rounds
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

grant select, insert, update, delete on public.cardio_rounds to anon, authenticated;
