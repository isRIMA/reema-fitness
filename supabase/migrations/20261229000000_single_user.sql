-- Single-user mode: no Supabase Auth session is required.
-- Safe to run after 20261228000000_init.sql and 20261228010000_workout_flow.sql.
-- Fresh setups that apply all three files in order also work.
--
-- The owner UUID below must stay in sync with DEFAULT_OWNER_ID in src/lib/owner.ts
-- unless NEXT_PUBLIC_OWNER_ID is set to the same value.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Fixed owner (keeps existing foreign keys to auth.users)
-- ---------------------------------------------------------------------------
do $$
declare
  owner uuid := '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0';
  owner_email text := 'owner@reema-fitness.local';
begin
  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    is_super_admin
  ) values (
    '00000000-0000-0000-0000-000000000000',
    owner,
    'authenticated',
    'authenticated',
    owner_email,
    crypt(gen_random_uuid()::text, gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"ريما"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    '',
    false
  )
  on conflict (id) do nothing;

  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    gen_random_uuid(),
    owner,
    jsonb_build_object('sub', owner::text, 'email', owner_email),
    'email',
    owner::text,
    now(),
    now(),
    now()
  )
  on conflict (provider, provider_id) do nothing;
exception
  when unique_violation then
    null;
  when undefined_column then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000',
      owner,
      'authenticated',
      'authenticated',
      owner_email,
      crypt(gen_random_uuid()::text, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"display_name":"ريما"}'::jsonb,
      now(),
      now()
    )
    on conflict (id) do nothing;
end $$;

insert into public.profiles (id, display_name)
values ('7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0', 'ريما')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Move any existing signed-in user's rows onto the fixed owner
-- ---------------------------------------------------------------------------
do $$
declare
  v_owner uuid := '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0';
  source uuid;
  tbl text;
  tables text[] := array[
    'foods',
    'recipes',
    'recipe_ingredients',
    'meal_entries',
    'favorite_meals',
    'favorite_meal_items',
    'body_logs',
    'custom_measurement_defs',
    'custom_measurement_values',
    'inbody_reports',
    'exercises',
    'workout_plans',
    'workout_plan_days',
    'workout_plan_exercises',
    'workout_sessions',
    'workout_session_exercises',
    'workout_sets',
    'day_notes'
  ];
begin
  select id into source
  from public.profiles
  where id <> v_owner
  order by updated_at desc
  limit 1;

  if source is not null then
    update public.profiles as dest
    set
      display_name = src.display_name,
      age = src.age,
      height_cm = src.height_cm,
      current_weight_kg = src.current_weight_kg,
      sex = src.sex,
      activity_level = src.activity_level,
      goal = src.goal,
      goal_rate_kg_per_week = src.goal_rate_kg_per_week,
      calorie_target = src.calorie_target,
      protein_target_g = src.protein_target_g,
      carbs_target_g = src.carbs_target_g,
      fat_target_g = src.fat_target_g,
      weight_unit = src.weight_unit,
      length_unit = src.length_unit,
      week_start_day = src.week_start_day,
      theme = src.theme,
      reminder_enabled = src.reminder_enabled,
      reminder_time = src.reminder_time,
      reminder_nutrition = src.reminder_nutrition,
      reminder_workout = src.reminder_workout,
      reminder_weight = src.reminder_weight
    from public.profiles as src
    where dest.id = v_owner
      and src.id = source;
  end if;

  -- Keep a single active plan after remapping user_id.
  update public.workout_plans
  set is_active = false
  where is_active = true
    and archived_at is null
    and id not in (
      select id from public.workout_plans
      where is_active = true and archived_at is null
      order by updated_at desc
      limit 1
    );

  foreach tbl in array tables loop
    execute format('update public.%I set user_id = $1 where user_id is distinct from $1', tbl)
      using v_owner;
  end loop;

  update public.inbody_reports
  set file_path = v_owner::text || substr(file_path, position('/' in file_path))
  where file_path is not null
    and position('/' in file_path) > 0
    and file_path not like v_owner::text || '/%';

  update public.exercises
  set media_path = v_owner::text || substr(media_path, position('/' in media_path))
  where media_path is not null
    and position('/' in media_path) > 0
    and media_path not like v_owner::text || '/%';

  update public.workout_session_exercises
  set media_path = v_owner::text || substr(media_path, position('/' in media_path))
  where media_path is not null
    and position('/' in media_path) > 0
    and media_path not like v_owner::text || '/%';

  update storage.objects
  set name = v_owner::text || substr(name, position('/' in name))
  where bucket_id in ('inbody-files', 'exercise-media')
    and position('/' in name) > 0
    and name not like v_owner::text || '/%';

  delete from public.profiles where id <> v_owner;
end $$;

-- ---------------------------------------------------------------------------
-- Replace Auth/RLS policies with anon + authenticated access for this owner
-- ---------------------------------------------------------------------------
drop policy if exists profiles_own on public.profiles;
drop policy if exists foods_own on public.foods;
drop policy if exists recipes_own on public.recipes;
drop policy if exists recipe_ingredients_own on public.recipe_ingredients;
drop policy if exists meal_entries_own on public.meal_entries;
drop policy if exists favorite_meals_own on public.favorite_meals;
drop policy if exists favorite_meal_items_own on public.favorite_meal_items;
drop policy if exists body_logs_own on public.body_logs;
drop policy if exists custom_measurement_defs_own on public.custom_measurement_defs;
drop policy if exists custom_measurement_values_own on public.custom_measurement_values;
drop policy if exists inbody_reports_own on public.inbody_reports;
drop policy if exists exercises_own on public.exercises;
drop policy if exists workout_plans_own on public.workout_plans;
drop policy if exists workout_plan_days_own on public.workout_plan_days;
drop policy if exists workout_plan_exercises_own on public.workout_plan_exercises;
drop policy if exists workout_sessions_own on public.workout_sessions;
drop policy if exists workout_session_exercises_own on public.workout_session_exercises;
drop policy if exists workout_sets_own on public.workout_sets;
drop policy if exists day_notes_own on public.day_notes;

drop policy if exists profiles_single_user on public.profiles;
drop policy if exists foods_single_user on public.foods;
drop policy if exists recipes_single_user on public.recipes;
drop policy if exists recipe_ingredients_single_user on public.recipe_ingredients;
drop policy if exists meal_entries_single_user on public.meal_entries;
drop policy if exists favorite_meals_single_user on public.favorite_meals;
drop policy if exists favorite_meal_items_single_user on public.favorite_meal_items;
drop policy if exists body_logs_single_user on public.body_logs;
drop policy if exists custom_measurement_defs_single_user on public.custom_measurement_defs;
drop policy if exists custom_measurement_values_single_user on public.custom_measurement_values;
drop policy if exists inbody_reports_single_user on public.inbody_reports;
drop policy if exists exercises_single_user on public.exercises;
drop policy if exists workout_plans_single_user on public.workout_plans;
drop policy if exists workout_plan_days_single_user on public.workout_plan_days;
drop policy if exists workout_plan_exercises_single_user on public.workout_plan_exercises;
drop policy if exists workout_sessions_single_user on public.workout_sessions;
drop policy if exists workout_session_exercises_single_user on public.workout_session_exercises;
drop policy if exists workout_sets_single_user on public.workout_sets;
drop policy if exists day_notes_single_user on public.day_notes;

create policy profiles_single_user on public.profiles
  for all to anon, authenticated
  using (id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy foods_single_user on public.foods
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy recipes_single_user on public.recipes
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy recipe_ingredients_single_user on public.recipe_ingredients
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy meal_entries_single_user on public.meal_entries
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy favorite_meals_single_user on public.favorite_meals
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy favorite_meal_items_single_user on public.favorite_meal_items
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy body_logs_single_user on public.body_logs
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy custom_measurement_defs_single_user on public.custom_measurement_defs
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy custom_measurement_values_single_user on public.custom_measurement_values
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy inbody_reports_single_user on public.inbody_reports
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy exercises_single_user on public.exercises
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy workout_plans_single_user on public.workout_plans
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy workout_plan_days_single_user on public.workout_plan_days
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy workout_plan_exercises_single_user on public.workout_plan_exercises
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy workout_sessions_single_user on public.workout_sessions
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy workout_session_exercises_single_user on public.workout_session_exercises
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy workout_sets_single_user on public.workout_sets
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

create policy day_notes_single_user on public.day_notes
  for all to anon, authenticated
  using (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid)
  with check (user_id = '7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0'::uuid);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Private storage: anon/publishable key can upload, read, and sign URLs
-- ---------------------------------------------------------------------------
drop policy if exists inbody_files_select on storage.objects;
drop policy if exists inbody_files_insert on storage.objects;
drop policy if exists inbody_files_update on storage.objects;
drop policy if exists inbody_files_delete on storage.objects;
drop policy if exists exercise_media_select on storage.objects;
drop policy if exists exercise_media_insert on storage.objects;
drop policy if exists exercise_media_update on storage.objects;
drop policy if exists exercise_media_delete on storage.objects;

drop policy if exists inbody_files_single_user_select on storage.objects;
drop policy if exists inbody_files_single_user_insert on storage.objects;
drop policy if exists inbody_files_single_user_update on storage.objects;
drop policy if exists inbody_files_single_user_delete on storage.objects;
drop policy if exists exercise_media_single_user_select on storage.objects;
drop policy if exists exercise_media_single_user_insert on storage.objects;
drop policy if exists exercise_media_single_user_update on storage.objects;
drop policy if exists exercise_media_single_user_delete on storage.objects;

create policy inbody_files_single_user_select on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'inbody-files');

create policy inbody_files_single_user_insert on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'inbody-files');

create policy inbody_files_single_user_update on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'inbody-files')
  with check (bucket_id = 'inbody-files');

create policy inbody_files_single_user_delete on storage.objects
  for delete to anon, authenticated
  using (bucket_id = 'inbody-files');

create policy exercise_media_single_user_select on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'exercise-media');

create policy exercise_media_single_user_insert on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'exercise-media');

create policy exercise_media_single_user_update on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'exercise-media')
  with check (bucket_id = 'exercise-media');

create policy exercise_media_single_user_delete on storage.objects
  for delete to anon, authenticated
  using (bucket_id = 'exercise-media');
