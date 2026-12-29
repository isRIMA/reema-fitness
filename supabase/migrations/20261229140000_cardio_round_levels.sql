-- Difficulty level for treadmill interval rounds.
-- Old speed and incline columns stay in place and are no longer required.
-- Run after 20261229120000_cardio_intervals.sql.

alter table public.cardio_rounds
  add column if not exists difficulty_level numeric(6, 1)
  check (difficulty_level is null or difficulty_level > 0);

alter table public.cardio_rounds
  alter column kind drop not null;

alter table public.cardio_rounds
  alter column speed_kmh drop not null;

alter table public.cardio_rounds
  drop constraint if exists cardio_rounds_speed_kmh_check;

alter table public.cardio_rounds
  add constraint cardio_rounds_speed_kmh_check
  check (speed_kmh is null or speed_kmh > 0);

alter table public.cardio_rounds
  drop constraint if exists cardio_rounds_kind_check;

alter table public.cardio_rounds
  add constraint cardio_rounds_kind_check
  check (kind is null or kind in ('fast', 'slow'));
