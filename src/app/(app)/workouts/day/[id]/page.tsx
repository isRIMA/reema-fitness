"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { ExerciseThumb } from "@/components/workouts/ExerciseThumb";
import { errorMessage } from "@/lib/errors";
import { formatLastTime, targetLabel } from "@/lib/exercise-media";
import { startWorkoutSession, loadLastPerformance, type LastPerformance } from "@/lib/workout-session";
import type { Exercise, WorkoutPlan, WorkoutPlanDay, WorkoutPlanExercise, WorkoutSession } from "@/lib/types";

export default function WorkoutDayPreviewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { profile, toast } = useApp();
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [day, setDay] = useState<WorkoutPlanDay | null>(null);
  const [items, setItems] = useState<WorkoutPlanExercise[]>([]);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [previous, setPrevious] = useState<Record<string, LastPerformance>>({});
  const [openSession, setOpenSession] = useState<WorkoutSession | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!profile || !params.id) return;
    let active = true;
    async function load() {
      const supabase = createClient();
      const dayRes = await supabase.from("workout_plan_days").select("*").eq("id", params.id).maybeSingle();
      if (dayRes.error || !dayRes.data) {
        toast(dayRes.error?.message || "الحصة غير موجودة", "err");
        return;
      }
      const dayRow = dayRes.data as WorkoutPlanDay;
      const [planRes, itemRes, libRes, sessionRes] = await Promise.all([
        supabase.from("workout_plans").select("*").eq("id", dayRow.plan_id).maybeSingle(),
        supabase.from("workout_plan_exercises").select("*").eq("plan_day_id", dayRow.id).order("sort_order"),
        supabase.from("exercises").select("*"),
        supabase.from("workout_sessions").select("*").eq("plan_day_id", dayRow.id).eq("status", "in_progress").limit(1),
      ]);
      if (planRes.error || itemRes.error || libRes.error || sessionRes.error) {
        toast("تعذر تحميل معاينة الحصة", "err");
        return;
      }
      const planItems = (itemRes.data ?? []) as WorkoutPlanExercise[];
      const last = await loadLastPerformance(supabase, planItems.map((item) => item.exercise_id));
      if (!active) return;
      setDay(dayRow);
      setPlan((planRes.data ?? null) as WorkoutPlan | null);
      setItems(planItems);
      setLibrary((libRes.data ?? []) as Exercise[]);
      setPrevious(last);
      setOpenSession(((sessionRes.data ?? [])[0] ?? null) as WorkoutSession | null);
    }
    void load();
    return () => {
      active = false;
    };
  }, [profile, params.id, toast]);

  async function start() {
    if (!plan || !day) return;
    setStarting(true);
    try {
      const supabase = createClient();
      const sessionId = await startWorkoutSession(supabase, plan, day, items, library);
      router.push(`/workouts/session/${sessionId}`);
    } catch (err) {
      toast(errorMessage(err, "تعذر بدء التمرين"), "err");
    } finally {
      setStarting(false);
    }
  }

  if (!day) return <p className="py-10 text-center text-muted">جارٍ تحميل الحصة...</p>;

  return (
    <div className="space-y-4 pb-8">
      <Link href="/workouts" className="text-sm font-semibold text-teal">العودة للحصص</Link>
      <div className="hero-teal">
        <div className="relative z-10 text-sm text-white/80">{plan?.name}</div>
        <h1 className="relative z-10 text-3xl font-extrabold">{day.short_label || day.name}</h1>
        <p className="relative z-10 mt-1 text-sm text-white/85">معاينة فقط. لن تُسجَّل الجلسة إلا بعد بدء تمرين اليوم.</p>
      </div>

      <button className="btn btn-lime w-full py-4 text-lg" disabled={starting || day.is_rest} onClick={() => void start()}>
        {starting ? "جارٍ التحضير..." : openSession ? "متابعة تمرين اليوم" : "ابدئي تمرين اليوم"}
      </button>

      {day.notes ? <p className="card p-4 text-sm leading-7">{day.notes}</p> : null}
      {day.cardio_note ? <p className="text-sm text-muted">{day.cardio_note}</p> : null}

      <div className="space-y-3">
        {items.map((item, index) => {
          const exercise = library.find((row) => row.id === item.exercise_id);
          const last = previous[item.exercise_id];
          return (
            <article key={item.id} className="card flex gap-3 p-3">
              <ExerciseThumb
                name={exercise?.name ?? "تمرين"}
                mediaUrl={exercise?.media_url}
                mediaPath={exercise?.media_path}
                size={72}
              />
              <div className="min-w-0 flex-1">
                <div className="font-bold">{index + 1}. {exercise?.name ?? "تمرين"}</div>
                <p className="text-sm text-muted">
                  {item.target_sets} مجموعات · {targetLabel(item.target_reps_min, item.target_reps_max, item.rep_mode ?? "reps", item.per_side)}
                </p>
                {item.target_weight_kg != null ? <p className="text-sm">الوزن المستهدف: {item.target_weight_kg} كجم</p> : null}
                <p className="text-sm">{formatLastTime(last?.weight ?? null, last?.reps ?? null, item.rep_mode ?? "reps")}</p>
                {item.alternative ? <p className="text-xs text-muted">بديل: {item.alternative}</p> : null}
                {item.notes ? <p className="text-xs text-muted">{item.notes}</p> : null}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
