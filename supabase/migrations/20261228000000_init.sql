-- Fitness & Nutrition Tracker
-- Each authenticated user can only read and write their own rows.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  age integer check (age is null or (age >= 10 and age <= 120)),
  height_cm numeric(6, 2) check (height_cm is null or height_cm > 0),
  current_weight_kg numeric(6, 2) check (current_weight_kg is null or current_weight_kg > 0),
  sex text check (sex is null or sex in ('male', 'female')),
  activity_level text check (
    activity_level is null
    or activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')
  ),
  goal text not null default 'maintain' check (goal in ('maintain', 'cut', 'bulk', 'recomposition')),
  goal_rate_kg_per_week numeric(4, 2) not null default 0,
  calorie_target integer not null default 2000 check (calorie_target > 0),
  protein_target_g numeric(6, 1) not null default 120 check (protein_target_g >= 0),
  carbs_target_g numeric(6, 1) not null default 200 check (carbs_target_g >= 0),
  fat_target_g numeric(6, 1) not null default 65 check (fat_target_g >= 0),
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  length_unit text not null default 'cm' check (length_unit in ('cm', 'in')),
  week_start_day smallint not null default 6 check (week_start_day between 0 and 6),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  reminder_enabled boolean not null default false,
  reminder_time time,
  reminder_nutrition boolean not null default true,
  reminder_workout boolean not null default true,
  reminder_weight boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Nutrition
-- ---------------------------------------------------------------------------
create table public.foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  basis text not null check (basis in ('per_100g', 'per_100ml', 'per_serving')),
  serving_label text,
  grams_per_serving numeric(8, 2) check (grams_per_serving is null or grams_per_serving > 0),
  calories numeric(8, 2) not null default 0 check (calories >= 0),
  protein_g numeric(8, 2) not null default 0 check (protein_g >= 0),
  carbs_g numeric(8, 2) not null default 0 check (carbs_g >= 0),
  fat_g numeric(8, 2) not null default 0 check (fat_g >= 0),
  is_favorite boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  servings numeric(6, 2) not null default 1 check (servings > 0),
  notes text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  food_id uuid references public.foods (id) on delete set null,
  name text not null,
  quantity numeric(10, 2) not null check (quantity > 0),
  unit text not null check (unit in ('g', 'ml', 'serving')),
  calories numeric(8, 2) not null default 0,
  protein_g numeric(8, 2) not null default 0,
  carbs_g numeric(8, 2) not null default 0,
  fat_g numeric(8, 2) not null default 0,
  sort_order integer not null default 0
);

create table public.meal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  food_id uuid references public.foods (id) on delete set null,
  recipe_id uuid references public.recipes (id) on delete set null,
  name text not null,
  quantity numeric(10, 2) not null check (quantity > 0),
  unit text not null check (unit in ('g', 'ml', 'serving')),
  basis text not null default 'manual' check (basis in ('per_100g', 'per_100ml', 'per_serving', 'manual')),
  base_calories numeric(8, 2),
  base_protein_g numeric(8, 2),
  base_carbs_g numeric(8, 2),
  base_fat_g numeric(8, 2),
  grams_per_serving numeric(8, 2),
  calories numeric(8, 2) not null default 0 check (calories >= 0),
  protein_g numeric(8, 2) not null default 0 check (protein_g >= 0),
  carbs_g numeric(8, 2) not null default 0 check (carbs_g >= 0),
  fat_g numeric(8, 2) not null default 0 check (fat_g >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.favorite_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  created_at timestamptz not null default now()
);

create table public.favorite_meal_items (
  id uuid primary key default gen_random_uuid(),
  favorite_meal_id uuid not null references public.favorite_meals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  food_id uuid references public.foods (id) on delete set null,
  recipe_id uuid references public.recipes (id) on delete set null,
  name text not null,
  quantity numeric(10, 2) not null check (quantity > 0),
  unit text not null check (unit in ('g', 'ml', 'serving')),
  basis text not null default 'manual' check (basis in ('per_100g', 'per_100ml', 'per_serving', 'manual')),
  base_calories numeric(8, 2),
  base_protein_g numeric(8, 2),
  base_carbs_g numeric(8, 2),
  base_fat_g numeric(8, 2),
  grams_per_serving numeric(8, 2),
  calories numeric(8, 2) not null default 0,
  protein_g numeric(8, 2) not null default 0,
  carbs_g numeric(8, 2) not null default 0,
  fat_g numeric(8, 2) not null default 0,
  sort_order integer not null default 0
);

-- ---------------------------------------------------------------------------
-- Body measurements
-- ---------------------------------------------------------------------------
create table public.body_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  weight_kg numeric(6, 2),
  chest_cm numeric(6, 2),
  waist_cm numeric(6, 2),
  abdomen_cm numeric(6, 2),
  hips_cm numeric(6, 2),
  right_arm_cm numeric(6, 2),
  left_arm_cm numeric(6, 2),
  right_thigh_cm numeric(6, 2),
  left_thigh_cm numeric(6, 2),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.custom_measurement_defs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  unit text not null default 'cm' check (unit in ('cm', 'kg', 'percent', 'other')),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.custom_measurement_values (
  id uuid primary key default gen_random_uuid(),
  body_log_id uuid not null references public.body_logs (id) on delete cascade,
  def_id uuid not null references public.custom_measurement_defs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  value numeric(8, 2) not null,
  unique (body_log_id, def_id)
);

-- ---------------------------------------------------------------------------
-- InBody
-- ---------------------------------------------------------------------------
create table public.inbody_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  report_date date not null,
  file_path text,
  file_name text,
  file_mime text,
  weight_kg numeric(6, 2),
  smm_kg numeric(6, 2),
  body_fat_mass_kg numeric(6, 2),
  pbf numeric(5, 2),
  bmi numeric(5, 2),
  total_body_water_l numeric(6, 2),
  protein_kg numeric(6, 2),
  minerals_kg numeric(6, 2),
  visceral_fat_level numeric(5, 1),
  inbody_score numeric(5, 1),
  notes text,
  ocr_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Workouts
-- ---------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  target_muscle text,
  media_url text,
  media_path text,
  image_credit text,
  instructions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  is_active boolean not null default false,
  archived_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workout_plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.workout_plans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  weekday smallint check (weekday is null or (weekday between 0 and 6)),
  name text not null,
  is_rest boolean not null default false,
  sort_order integer not null default 0,
  short_label text,
  notes text,
  cardio_note text
);

create table public.workout_plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_day_id uuid not null references public.workout_plan_days (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  sort_order integer not null default 0,
  target_sets integer not null default 3 check (target_sets > 0),
  target_reps_min integer not null default 8 check (target_reps_min > 0),
  target_reps_max integer not null default 12 check (target_reps_max >= target_reps_min),
  target_weight_kg numeric(6, 2),
  rest_seconds integer not null default 90 check (rest_seconds >= 0),
  notes text,
  rep_mode text not null default 'reps' check (rep_mode in ('reps', 'seconds')),
  per_side boolean not null default false,
  alternative text,
  load_increment_min_kg numeric(4, 2),
  load_increment_max_kg numeric(4, 2),
  target_rir_min numeric(3, 1) default 1,
  target_rir_max numeric(3, 1) default 2
);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid references public.workout_plans (id) on delete set null,
  plan_day_id uuid references public.workout_plan_days (id) on delete set null,
  plan_name text,
  day_name text,
  session_date date not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'cancelled')),
  notes text
);

create table public.workout_session_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid references public.exercises (id) on delete set null,
  name text not null,
  target_muscle text,
  media_url text,
  media_path text,
  image_credit text,
  sort_order integer not null default 0,
  target_sets integer not null,
  target_reps_min integer not null,
  target_reps_max integer not null,
  target_weight_kg numeric(6, 2),
  rest_seconds integer not null default 90,
  notes text,
  rep_mode text not null default 'reps' check (rep_mode in ('reps', 'seconds')),
  per_side boolean not null default false,
  alternative text,
  load_increment_min_kg numeric(4, 2),
  load_increment_max_kg numeric(4, 2),
  target_rir_min numeric(3, 1) default 1,
  target_rir_max numeric(3, 1) default 2
);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  session_exercise_id uuid not null references public.workout_session_exercises (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  set_number integer not null check (set_number > 0),
  weight_kg numeric(6, 2),
  reps integer check (reps is null or reps >= 0),
  rpe numeric(3, 1) check (rpe is null or (rpe >= 1 and rpe <= 10)),
  rir numeric(3, 1) check (rir is null or (rir >= 0 and rir <= 10)),
  good_form boolean,
  is_done boolean not null default false,
  notes text,
  completed_at timestamptz,
  unique (session_exercise_id, set_number)
);

create table public.day_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  note_date date not null,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  unique (user_id, note_date)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index foods_user_name_idx on public.foods (user_id, name);
create index foods_user_fav_idx on public.foods (user_id, is_favorite);
create index recipes_user_idx on public.recipes (user_id, name);
create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id, sort_order);
create index meal_entries_user_date_idx on public.meal_entries (user_id, entry_date);
create index meal_entries_user_date_meal_idx on public.meal_entries (user_id, entry_date, meal_type);
create index favorite_meals_user_idx on public.favorite_meals (user_id);
create index favorite_meal_items_meal_idx on public.favorite_meal_items (favorite_meal_id, sort_order);
create index body_logs_user_date_idx on public.body_logs (user_id, logged_on desc);
create index custom_measurement_values_log_idx on public.custom_measurement_values (body_log_id);
create index inbody_reports_user_date_idx on public.inbody_reports (user_id, report_date desc);
create index exercises_user_name_idx on public.exercises (user_id, name);
create index workout_plans_user_idx on public.workout_plans (user_id, is_active);
create index workout_plan_days_plan_idx on public.workout_plan_days (plan_id, sort_order);
create index workout_plan_exercises_day_idx on public.workout_plan_exercises (plan_day_id, sort_order);
create index workout_sessions_user_date_idx on public.workout_sessions (user_id, session_date desc);
create index workout_session_exercises_session_idx on public.workout_session_exercises (session_id, sort_order);
create index workout_sets_exercise_idx on public.workout_sets (session_exercise_id, set_number);
create index day_notes_user_date_idx on public.day_notes (user_id, note_date);

-- Only one active plan per user.
create unique index workout_plans_one_active_idx
  on public.workout_plans (user_id)
  where is_active = true and archived_at is null;

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger foods_updated_at before update on public.foods
  for each row execute function public.set_updated_at();
create trigger recipes_updated_at before update on public.recipes
  for each row execute function public.set_updated_at();
create trigger meal_entries_updated_at before update on public.meal_entries
  for each row execute function public.set_updated_at();
create trigger body_logs_updated_at before update on public.body_logs
  for each row execute function public.set_updated_at();
create trigger inbody_reports_updated_at before update on public.inbody_reports
  for each row execute function public.set_updated_at();
create trigger exercises_updated_at before update on public.exercises
  for each row execute function public.set_updated_at();
create trigger workout_plans_updated_at before update on public.workout_plans
  for each row execute function public.set_updated_at();
create trigger day_notes_updated_at before update on public.day_notes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- New user profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profile current weight in sync with the latest dated body log.
create or replace function public.sync_profile_weight()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  latest numeric(6, 2);
begin
  select weight_kg into latest
  from public.body_logs
  where user_id = new.user_id
    and weight_kg is not null
  order by logged_on desc, created_at desc
  limit 1;

  if latest is not null then
    update public.profiles
      set current_weight_kg = latest
      where id = new.user_id;
  end if;
  return new;
end;
$$;

create trigger body_logs_sync_weight
  after insert or update of weight_kg on public.body_logs
  for each row execute function public.sync_profile_weight();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.foods enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.meal_entries enable row level security;
alter table public.favorite_meals enable row level security;
alter table public.favorite_meal_items enable row level security;
alter table public.body_logs enable row level security;
alter table public.custom_measurement_defs enable row level security;
alter table public.custom_measurement_values enable row level security;
alter table public.inbody_reports enable row level security;
alter table public.exercises enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_plan_days enable row level security;
alter table public.workout_plan_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_session_exercises enable row level security;
alter table public.workout_sets enable row level security;
alter table public.day_notes enable row level security;

create policy profiles_own on public.profiles
  for all to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy foods_own on public.foods
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy recipes_own on public.recipes
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy recipe_ingredients_own on public.recipe_ingredients
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy meal_entries_own on public.meal_entries
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy favorite_meals_own on public.favorite_meals
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy favorite_meal_items_own on public.favorite_meal_items
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy body_logs_own on public.body_logs
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy custom_measurement_defs_own on public.custom_measurement_defs
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy custom_measurement_values_own on public.custom_measurement_values
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy inbody_reports_own on public.inbody_reports
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy exercises_own on public.exercises
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy workout_plans_own on public.workout_plans
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy workout_plan_days_own on public.workout_plan_days
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy workout_plan_exercises_own on public.workout_plan_exercises
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy workout_sessions_own on public.workout_sessions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy workout_session_exercises_own on public.workout_session_exercises
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy workout_sets_own on public.workout_sets
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy day_notes_own on public.day_notes
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------------------------------------------------------------------------
-- Private storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'inbody-files',
    'inbody-files',
    false,
    10485760,
    array['application/pdf', 'image/jpeg', 'image/png']
  ),
  (
    'exercise-media',
    'exercise-media',
    false,
    20971520,
    array['image/jpeg', 'image/png', 'image/webp', 'video/mp4']
  )
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy inbody_files_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'inbody-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy inbody_files_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'inbody-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy inbody_files_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'inbody-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'inbody-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy inbody_files_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'inbody-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy exercise_media_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'exercise-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy exercise_media_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'exercise-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy exercise_media_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'exercise-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'exercise-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy exercise_media_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'exercise-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
