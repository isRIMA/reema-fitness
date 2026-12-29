-- Machine cardio cards: treadmill, jump rope, stairs floors, and jump counts.
-- Existing cardio rows and columns stay in place. Run after 20261229140000_cardio_round_levels.sql.

alter table public.cardio_logs
  drop constraint if exists cardio_logs_cardio_type_check;

alter table public.cardio_logs
  add constraint cardio_logs_cardio_type_check check (
    cardio_type in (
      'treadmill_intervals',
      'treadmill',
      'walking',
      'brisk_walking',
      'running',
      'cycling',
      'elliptical',
      'stairs',
      'jump_rope',
      'swimming',
      'other'
    )
  );

alter table public.cardio_logs
  add column if not exists floors_climbed integer
  check (floors_climbed is null or floors_climbed >= 0);

alter table public.cardio_logs
  add column if not exists jump_count integer
  check (jump_count is null or jump_count >= 0);
