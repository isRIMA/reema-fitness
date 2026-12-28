import type { SupabaseClient } from "@supabase/supabase-js";
import { currentUserId } from "@/lib/db";
import { todayISO } from "@/lib/format";
import type { Exercise, WorkoutPlan, WorkoutPlanDay, WorkoutPlanExercise, WorkoutSession, WorkoutSet } from "@/lib/types";

export type LastPerformance = {
  weight: number | null;
  reps: number | null;
  sets: { set_number: number; weight: number | null; reps: number | null }[];
};

export async function loadLastPerformance(
  supabase: SupabaseClient,
  exerciseIds: string[],
  excludeSessionId?: string,
): Promise<Record<string, LastPerformance>> {
  const result: Record<string, LastPerformance> = {};
  if (exerciseIds.length === 0) return result;

  let sessionsQuery = supabase
    .from("workout_sessions")
    .select("id, session_date")
    .eq("status", "completed")
    .order("session_date", { ascending: false })
    .limit(40);
  if (excludeSessionId) sessionsQuery = sessionsQuery.neq("id", excludeSessionId);
  const sessions = await sessionsQuery;
  if (sessions.error) throw sessions.error;
  const sessionIds = (sessions.data ?? []).map((item) => item.id);
  if (sessionIds.length === 0) return result;

  const exercises = await supabase
    .from("workout_session_exercises")
    .select("id, exercise_id, session_id")
    .in("session_id", sessionIds)
    .in("exercise_id", exerciseIds);
  if (exercises.error) throw exercises.error;

  const exerciseRows = exercises.data ?? [];
  const rowIds = exerciseRows.map((item) => item.id);
  if (rowIds.length === 0) return result;

  const sets = await supabase.from("workout_sets").select("*").in("session_exercise_id", rowIds).eq("is_done", true);
  if (sets.error) throw sets.error;
  const setRows = (sets.data ?? []) as WorkoutSet[];

  for (const exerciseId of exerciseIds) {
    for (const session of sessions.data ?? []) {
      const row = exerciseRows.find((item) => item.exercise_id === exerciseId && item.session_id === session.id);
      if (!row) continue;
      const done = setRows
        .filter((item) => item.session_exercise_id === row.id)
        .sort((a, b) => a.set_number - b.set_number);
      if (done.length === 0) continue;
      const top = [...done].sort((a, b) => Number(b.weight_kg ?? 0) - Number(a.weight_kg ?? 0) || (b.reps ?? 0) - (a.reps ?? 0))[0];
      result[exerciseId] = {
        weight: top.weight_kg == null ? null : Number(top.weight_kg),
        reps: top.reps,
        sets: done.map((item) => ({
          set_number: item.set_number,
          weight: item.weight_kg == null ? null : Number(item.weight_kg),
          reps: item.reps,
        })),
      };
      break;
    }
  }
  return result;
}

export async function startWorkoutSession(
  supabase: SupabaseClient,
  plan: WorkoutPlan,
  day: WorkoutPlanDay,
  planExercises: WorkoutPlanExercise[],
  library: Exercise[],
): Promise<string> {
  const userId = await currentUserId(supabase);
  const open = await supabase
    .from("workout_sessions")
    .select("id")
    .eq("plan_day_id", day.id)
    .eq("status", "in_progress")
    .order("started_at", { ascending: false })
    .limit(1);
  if (open.error) throw open.error;
  if (open.data?.[0]) return open.data[0].id;

  const session = await supabase.from("workout_sessions").insert({
    user_id: userId,
    plan_id: plan.id,
    plan_day_id: day.id,
    plan_name: plan.name,
    day_name: day.short_label || day.name,
    session_date: todayISO(),
    status: "in_progress",
    notes: [day.notes, day.cardio_note].filter(Boolean).join("\n") || null,
  }).select("*").single();
  if (session.error || !session.data) throw session.error;

  const dayExercises = planExercises
    .filter((item) => item.plan_day_id === day.id)
    .sort((a, b) => a.sort_order - b.sort_order);
  if (dayExercises.length === 0) return (session.data as WorkoutSession).id;

  const previous = await loadLastPerformance(
    supabase,
    dayExercises.map((item) => item.exercise_id),
  );

  const rows = dayExercises.map((item) => {
    const lib = library.find((exercise) => exercise.id === item.exercise_id);
    return {
      session_id: session.data.id,
      user_id: userId,
      exercise_id: item.exercise_id,
      name: lib?.name ?? "تمرين",
      target_muscle: lib?.target_muscle ?? null,
      media_url: lib?.media_url ?? null,
      media_path: lib?.media_path ?? null,
      image_credit: lib?.image_credit ?? null,
      sort_order: item.sort_order,
      target_sets: item.target_sets,
      target_reps_min: item.target_reps_min,
      target_reps_max: item.target_reps_max,
      target_weight_kg: item.target_weight_kg,
      rest_seconds: item.rest_seconds,
      notes: item.notes,
      rep_mode: item.rep_mode ?? "reps",
      per_side: item.per_side ?? false,
      alternative: item.alternative ?? null,
      load_increment_min_kg: item.load_increment_min_kg ?? null,
      load_increment_max_kg: item.load_increment_max_kg ?? null,
      target_rir_min: item.target_rir_min ?? 1,
      target_rir_max: item.target_rir_max ?? 2,
    };
  });
  const inserted = await supabase.from("workout_session_exercises").insert(rows).select("*");
  if (inserted.error || !inserted.data) throw inserted.error;

  const sets = inserted.data.flatMap((exercise) => {
    const last = exercise.exercise_id ? previous[exercise.exercise_id] : undefined;
    return Array.from({ length: exercise.target_sets }, (_, index) => {
      const match = last?.sets.find((item) => item.set_number === index + 1) ?? last?.sets.at(-1);
      return {
        session_exercise_id: exercise.id,
        user_id: userId,
        set_number: index + 1,
        weight_kg: match?.weight ?? exercise.target_weight_kg,
        reps: match?.reps ?? null,
        is_done: false,
      };
    });
  });
  if (sets.length) {
    const setRes = await supabase.from("workout_sets").insert(sets);
    if (setRes.error) throw setRes.error;
  }
  return session.data.id as string;
}
