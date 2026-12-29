-- Swap Romanian Deadlift for Lying Leg Curl on Lower A (سفلي 1).
-- Past RDL session exercises and set logs stay attached to the original exercise.

insert into public.exercises (user_id, name, target_muscle, media_url, image_credit, instructions)
select distinct src.user_id,
  'ثني الرجل منبطحة',
  'خلفيات',
  '/exercises/lying-leg-curl.jpg',
  'gustavo5 · CC BY-SA 4.0 · https://wger.de',
  'Lying Leg Curl. استلقي على الجهاز واثني الرجلين، ثم انزلي ببطء وتحكّم. يبني الخلفيات بدون ضغط على أسفل الظهر.'
from public.exercises src
where src.name in ('رفعة رومانية', 'Romanian Deadlift')
  and not exists (
    select 1
    from public.exercises existing
    where existing.user_id = src.user_id
      and existing.name = 'ثني الرجل منبطحة'
  );

update public.workout_plan_exercises pe
set
  exercise_id = lying.id,
  target_sets = 3,
  target_reps_min = 10,
  target_reps_max = 12,
  rest_seconds = 90,
  notes = 'نزول بطيء وتحكّم، يبني الخلفيات بدون ضغط على أسفل الظهر',
  rep_mode = 'reps',
  per_side = false,
  load_increment_min_kg = 2.5,
  load_increment_max_kg = 5
from public.workout_plan_days d,
     public.exercises current_exercise,
     public.exercises lying
where pe.plan_day_id = d.id
  and current_exercise.id = pe.exercise_id
  and lying.user_id = d.user_id
  and lying.name = 'ثني الرجل منبطحة'
  and current_exercise.name in ('رفعة رومانية', 'Romanian Deadlift')
  and (d.short_label = 'سفلي 1' or d.name = 'سفلي 1');
