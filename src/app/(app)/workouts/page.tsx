"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { EmptyState } from "@/components/ui/EmptyState";
import { DateStrip } from "@/components/ui/DateStrip";
import { currentUserId } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { formatArabicDate, todayISO } from "@/lib/format";
import { applyReemaPlan, REEMA_PLAN_NAME } from "@/lib/reema-plan";
import type { WorkoutPlan, WorkoutPlanDay, WorkoutPlanExercise, WorkoutSession } from "@/lib/types";

function dayTitle(day: WorkoutPlanDay) {
  return day.short_label || day.name;
}

export default function WorkoutsPage() {
  const { profile, toast } = useApp();
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [days, setDays] = useState<WorkoutPlanDay[]>([]);
  const [exercises, setExercises] = useState<WorkoutPlanExercise[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [applying, setApplying] = useState(false);
  const [selectedDate, setSelectedDate] = useState(todayISO());

  async function load() {
    const supabase = createClient();
    const [planRes, dayRes, exRes, sessionRes] = await Promise.all([
      supabase.from("workout_plans").select("*").order("created_at", { ascending: false }),
      supabase.from("workout_plan_days").select("*").order("sort_order"),
      supabase.from("workout_plan_exercises").select("*").order("sort_order"),
      supabase.from("workout_sessions").select("*").eq("session_date", selectedDate).neq("status", "cancelled"),
    ]);
    if (planRes.error || dayRes.error || exRes.error || sessionRes.error) {
      toast(planRes.error?.message || dayRes.error?.message || "تعذر تحميل التمارين", "err");
      return;
    }
    setPlans((planRes.data ?? []) as WorkoutPlan[]);
    setDays((dayRes.data ?? []) as WorkoutPlanDay[]);
    setExercises((exRes.data ?? []) as WorkoutPlanExercise[]);
    setSessions((sessionRes.data ?? []) as WorkoutSession[]);
  }

  useEffect(() => {
    if (!profile) return;
    let active = true;
    async function loadWorkouts() {
      await load();
      if (!active) return;
    }
    void loadWorkouts();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, selectedDate]);

  const active = plans.find((plan) => plan.is_active && !plan.archived_at) ?? null;
  const trainingDays = active
    ? days.filter((day) => day.plan_id === active.id && !day.is_rest).sort((a, b) => a.sort_order - b.sort_order)
    : [];

  async function addTemplate() {
    setApplying(true);
    try {
      const supabase = createClient();
      const userId = await currentUserId();
      await applyReemaPlan(supabase, userId);
      toast("أُضيفت خطة ريما. اختاري الحصة التي ستتمرنينها اليوم.");
      await load();
    } catch (err) {
      toast(errorMessage(err, "تعذر إضافة الخطة"), "err");
    } finally {
      setApplying(false);
    }
  }

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;

  return (
    <div className="space-y-4">
      <DateStrip value={selectedDate} onChange={setSelectedDate} title="تمرين اليوم" />
      <p className="text-center text-sm text-muted">{formatArabicDate(selectedDate)}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link className="btn btn-ghost" href="/workouts/plans">الخطط</Link>
        <Link className="btn btn-ghost" href="/workouts/exercises">مكتبة التمارين</Link>
        <Link className="btn btn-ghost" href="/workouts/history">السجل</Link>
      </div>

      <section className="hero-teal">
        <div className="relative z-10 text-sm text-white/80">اختاري الحصة التي ستتمرنينها اليوم</div>
        <h2 className="relative z-10 mt-1 text-2xl font-extrabold">{active ? active.name : "لا توجد خطة نشطة"}</h2>
        <p className="relative z-10 mt-1 text-sm text-white/85">لا يوجد يوم أسبوع ثابت. افتحي الحصة للمعاينة ثم ابدئي تمرين اليوم.</p>
      </section>

      {!active ? (
        <section className="card space-y-3 p-4">
          <EmptyState title="أضيفي خطة لتظهر الحصص هنا" />
          <button className="btn btn-primary w-full" disabled={applying} onClick={() => void addTemplate()}>
            {applying ? "جارٍ الإضافة..." : `إضافة ${REEMA_PLAN_NAME}`}
          </button>
        </section>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2">
          {trainingDays.map((day) => {
            const count = exercises.filter((item) => item.plan_day_id === day.id).length;
            const open = sessions.find((session) => session.plan_day_id === day.id && session.status === "in_progress");
            return (
              <Link
                key={day.id}
                href={`/workouts/day/${day.id}`}
                className="hero-teal flex min-h-32 flex-col justify-between"
              >
                <div className="relative z-10">
                  <div className="text-sm text-white/80">الحصة</div>
                  <div className="text-2xl font-extrabold">{dayTitle(day)}</div>
                  <div className="mt-1 text-sm text-white/85">{count} تمارين</div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
                    <div className="h-full rounded-full bg-lime" style={{ width: open ? "70%" : "35%" }} />
                  </div>
                </div>
                <div className="relative z-10 mt-3 text-sm font-bold text-lime">{open ? "متابعة المعاينة" : "عرض التمارين"}</div>
              </Link>
            );
          })}
        </section>
      )}

      {active && active.name !== REEMA_PLAN_NAME ? (
        <button className="btn btn-ghost w-full" disabled={applying} onClick={() => void addTemplate()}>
          {applying ? "جارٍ الإضافة..." : `إضافة ${REEMA_PLAN_NAME}`}
        </button>
      ) : null}

      {sessions.length ? (
        <section className="card p-4">
          <h2 className="font-bold">جلسات اليوم</h2>
          <div className="mt-2 space-y-2">
            {sessions.map((session) => (
              <Link key={session.id} href={`/workouts/session/${session.id}`} className="block rounded-2xl bg-bg px-3 py-3">
                {session.day_name} · {session.status === "completed" ? "مكتملة" : "قيد التنفيذ"}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <p className="text-xs text-muted">
        صور التمارين من مصادر مرخّصة.{" "}
        <Link className="font-semibold text-teal" href="/workouts/credits">نسب الصور</Link>
      </p>
    </div>
  );
}
