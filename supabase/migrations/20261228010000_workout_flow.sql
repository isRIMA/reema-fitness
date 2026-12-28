-- Workout flow: sessions are chosen by name, not forced onto a weekday.
-- Safe to run after 20261228000000_init.sql, including if the init file was already updated.

alter table public.workout_plan_days
  alter column weekday drop not null;

alter table public.workout_plan_days
  drop constraint if exists workout_plan_days_weekday_check;

alter table public.workout_plan_days
  add constraint workout_plan_days_weekday_check
  check (weekday is null or (weekday between 0 and 6));

alter table public.workout_plan_days
  drop constraint if exists workout_plan_days_plan_id_weekday_key;

alter table public.workout_plan_days
  add column if not exists sort_order integer not null default 0,
  add column if not exists short_label text,
  add column if not exists notes text,
  add column if not exists cardio_note text;

update public.workout_plan_days
set sort_order = coalesce(weekday, sort_order)
where sort_order = 0 and weekday is not null;

create index if not exists workout_plan_days_plan_sort_idx
  on public.workout_plan_days (plan_id, sort_order);

alter table public.exercises
  add column if not exists image_credit text;

alter table public.workout_plan_exercises
  add column if not exists rep_mode text not null default 'reps',
  add column if not exists per_side boolean not null default false,
  add column if not exists alternative text,
  add column if not exists load_increment_min_kg numeric(4, 2),
  add column if not exists load_increment_max_kg numeric(4, 2),
  add column if not exists target_rir_min numeric(3, 1) default 1,
  add column if not exists target_rir_max numeric(3, 1) default 2;

alter table public.workout_plan_exercises
  drop constraint if exists workout_plan_exercises_rep_mode_check;

alter table public.workout_plan_exercises
  add constraint workout_plan_exercises_rep_mode_check
  check (rep_mode in ('reps', 'seconds'));

alter table public.workout_session_exercises
  add column if not exists image_credit text,
  add column if not exists rep_mode text not null default 'reps',
  add column if not exists per_side boolean not null default false,
  add column if not exists alternative text,
  add column if not exists load_increment_min_kg numeric(4, 2),
  add column if not exists load_increment_max_kg numeric(4, 2),
  add column if not exists target_rir_min numeric(3, 1) default 1,
  add column if not exists target_rir_max numeric(3, 1) default 2;

alter table public.workout_session_exercises
  drop constraint if exists workout_session_exercises_rep_mode_check;

alter table public.workout_session_exercises
  add constraint workout_session_exercises_rep_mode_check
  check (rep_mode in ('reps', 'seconds'));

alter table public.workout_sets
  add column if not exists rir numeric(3, 1);

alter table public.workout_sets
  drop constraint if exists workout_sets_rir_check;

alter table public.workout_sets
  add constraint workout_sets_rir_check
  check (rir is null or (rir >= 0 and rir <= 10));
