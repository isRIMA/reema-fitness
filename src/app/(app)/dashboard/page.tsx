"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Flame } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { Modal } from "@/components/ui/Modal";
import { StepsForm } from "@/components/steps/StepsForm";
import { remaining, sumNutrients } from "@/lib/calc/nutrition";
import { addDaysISO, endOfWeek, formatNumber, startOfWeek, todayISO } from "@/lib/format";
import { currentUserId, n } from "@/lib/db";
import { stepsGoal, stepsPercent } from "@/lib/cardio";
import { dailyWorkoutGoalPercent, foodWorkoutStreak } from "@/lib/streak";
import type { CardioLog, DailySteps, MealEntry, WorkoutSession } from "@/lib/types";
import { errorMessage } from "@/lib/errors";

function DashboardInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const today = todayISO();
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [historyMeals, setHistoryMeals] = useState<MealEntry[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [cardio, setCardio] = useState<CardioLog[]>([]);
  const [stepsRow, setStepsRow] = useState<DailySteps | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSteps, setSavingSteps] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(params.get("steps") === "1");

  useEffect(() => {
    if (!profile) return;
    const supabase = createClient();
    const from = addDaysISO(today, -60);

    async function load() {
      try {
        const [mealRes, historyRes, sessionRes, cardioRes, stepsRes] = await Promise.all([
          supabase.from("meal_entries").select("*").eq("entry_date", today),
          supabase.from("meal_entries").select("entry_date").gte("entry_date", from).lte("entry_date", today),
          supabase.from("workout_sessions").select("*").gte("session_date", from).eq("status", "completed"),
          supabase.from("cardio_logs").select("*").gte("logged_on", from).lte("logged_on", today),
          supabase.from("daily_steps").select("*").eq("step_date", today).maybeSingle(),
        ]);
        for (const res of [mealRes, historyRes, sessionRes, cardioRes, stepsRes]) {
          if (res.error) throw res.error;
        }
        setMeals((mealRes.data ?? []) as MealEntry[]);
        setHistoryMeals((historyRes.data ?? []) as MealEntry[]);
        setSessions((sessionRes.data ?? []) as WorkoutSession[]);
        setCardio((cardioRes.data ?? []) as CardioLog[]);
        setStepsRow((stepsRes.data as DailySteps | null) ?? null);
      } catch (err) {
        toast(errorMessage(err, "تعذر تحميل لوحة التحكم"), "err");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [profile, toast, today]);

  const todayTotals = useMemo(() => sumNutrients(meals.map(normalizeMeal)), [meals]);

  if (!profile || loading) {
    return <p className="py-10 text-center text-muted">جارٍ تحميل لوحة التحكم...</p>;
  }

  const weekStart = startOfWeek(today, profile.week_start_day);
  const weekEnd = endOfWeek(today, profile.week_start_day);
  const weekSessions = sessions.filter((session) => session.session_date >= weekStart && session.session_date <= weekEnd);
  const checkedDays = Math.min(4, weekSessions.length);
  const strengthToday = sessions.some((session) => session.session_date === today);
  const cardioToday = cardio.some((item) => item.logged_on === today);
  const workoutPct = dailyWorkoutGoalPercent(strengthToday, cardioToday);
  const daySteps = stepsRow ? n(stepsRow.steps) : 0;
  const goal = stepsGoal(profile.steps_goal);
  const stepsPct = stepsPercent(daySteps, goal);
  const consumed = todayTotals.calories;
  const target = profile.calorie_target;
  const left = remaining(consumed, target);
  const caloriePct = target > 0 ? Math.min(100, (consumed / target) * 100) : 0;

  const foodDays = new Set(historyMeals.map((item) => item.entry_date));
  const workoutDays = new Set([
    ...sessions.map((item) => item.session_date),
    ...cardio.map((item) => item.logged_on),
  ]);
  const completeDays = [...foodDays].filter((date) => workoutDays.has(date));
  const streak = foodWorkoutStreak(completeDays, today);

  async function saveSteps(steps: number) {
    setSavingSteps(true);
    try {
      const supabase = createClient();
      const userId = await currentUserId();
      const { error } = await supabase.from("daily_steps").upsert(
        { user_id: userId, step_date: today, steps },
        { onConflict: "user_id,step_date" },
      );
      if (error) throw error;
      setStepsRow({ id: stepsRow?.id ?? "", user_id: userId, step_date: today, steps });
      setStepsOpen(false);
      toast("حُفظت الخطوات");
    } catch (err) {
      toast(errorMessage(err, "تعذر حفظ الخطوات"), "err");
    } finally {
      setSavingSteps(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="dash-hero">
        <div className="dash-hero-rings" aria-hidden />
        <div className="relative z-10 text-right">
          <div className="text-[13px] font-medium text-white/90">أهلاً</div>
          <div className="mt-0.5 flex items-center justify-start gap-1">
            <div className="text-[42px] font-extrabold leading-none text-[#f4e36a]">{profile.display_name || "ريما"}</div>
            <Sparkles />
          </div>
          <p className="mt-2 text-[13px] leading-6 text-white">واصلي التقدم، ملخص يومك من لياقتك المسجلة فقط.</p>
        </div>

        <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 text-center">
          <HeroStat label="المستهلكات" value={formatNumber(consumed, 1)} />
          <HeroStat label="الهدف" value={formatNumber(target)} />
          <HeroStat label="المتبقي" value={formatNumber(left, 1)} />
        </div>

        <div className="dash-hero-inner relative z-10 mt-3">
          <div className="flex items-end gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dashboard/woman.png" alt="" className="h-[132px] w-auto shrink-0 object-contain" />
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex items-center gap-1.5">
                <Flame size={22} className="text-[#b6f23a]" fill="currentColor" />
                <Flame size={22} className="text-[#b6f23a]" fill="currentColor" />
                <Flame size={22} className="text-white" fill="currentColor" />
              </div>
              <div className="mt-1 text-[34px] font-extrabold leading-none text-[#f4e36a]">المستهلكات</div>
              <div className="mt-2 text-sm font-semibold text-white">
                {formatNumber(consumed, 1)} كالوري • من {formatNumber(target)}
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#b7e7ee]">
                <div className="h-full rounded-full bg-[#b6f23a]" style={{ width: `${caloriePct}%` }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="card p-4">
        <WorkoutStepsGauge
          workoutPct={workoutPct}
          stepsPct={stepsPct}
          steps={daySteps}
          stepsGoal={goal}
          onSteps={() => setStepsOpen(true)}
        />
      </section>

      <section className="card p-4">
        <h2 className="font-bold">هذا الأسبوع</h2>
        <div className="mt-3 flex items-center justify-between gap-2">
          {[0, 1, 2, 3].map((index) => {
            const done = index < checkedDays;
            return (
              <div
                key={index}
                className={`flex h-14 w-14 items-center justify-center rounded-full ${done ? "bg-lime text-[#1e2a32]" : "bg-card text-muted"}`}
                aria-label={done ? `يوم تمرين ${index + 1} مكتمل` : `يوم تمرين ${index + 1}`}
              >
                {done ? <Check size={26} strokeWidth={3} /> : <span className="text-sm font-bold">{index + 1}</span>}
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-card px-3 py-3">
          <Flame className="text-amber" fill="currentColor" size={22} />
          <div className="font-extrabold">{streak} أيام</div>
        </div>
      </section>

      <Modal open={stepsOpen} title="خطوات اليوم" onClose={() => setStepsOpen(false)}>
        <StepsForm
          initial={stepsRow ? n(stepsRow.steps) : null}
          goal={goal}
          saving={savingSteps}
          onSubmit={(steps) => void saveSteps(steps)}
        />
      </Modal>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] bg-white/20 px-2 py-3">
      <div className="text-sm font-semibold text-white">{label}</div>
      <div className="mt-1 text-[26px] font-extrabold leading-none text-white">{value}</div>
    </div>
  );
}

function Sparkles() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden className="mb-4">
      <path d="M8 16 L4 10" stroke="#f4e36a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 12 L10 5" stroke="#f4e36a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M16 14 L20 8" stroke="#f4e36a" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function WorkoutStepsGauge({
  workoutPct,
  stepsPct,
  steps,
  stepsGoal,
  onSteps,
}: {
  workoutPct: number;
  stepsPct: number;
  steps: number;
  stepsGoal: number;
  onSteps: () => void;
}) {
  const outer = 78;
  const inner = 54;
  const outerLen = Math.PI * outer;
  const innerLen = Math.PI * inner;
  return (
    <div className="text-center">
      <div className="text-sm font-bold text-muted">هدف التمرين اليومي</div>
      <div className="relative mx-auto mt-1 w-[250px]">
        <svg viewBox="0 0 220 130" className="w-full">
          <path d={semi(outer)} fill="none" stroke="#e6ecee" strokeWidth="16" strokeLinecap="round" />
          <path
            d={semi(outer)}
            fill="none"
            stroke="var(--lime)"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={`${(workoutPct / 100) * outerLen} ${outerLen}`}
          />
          <path d={semi(inner)} fill="none" stroke="#e6ecee" strokeWidth="10" strokeLinecap="round" />
          <path
            d={semi(inner)}
            fill="none"
            stroke="var(--teal)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${(Math.min(100, stepsPct) / 100) * innerLen} ${innerLen}`}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1">
          <div className="stat-number text-teal">{workoutPct}%</div>
          <div className="text-xs text-muted">مقاومة 50% · كارديو 50%</div>
        </div>
      </div>
      <button type="button" className="mt-2 text-sm font-bold text-teal-deep" onClick={onSteps}>
        خطوات {formatNumber(steps)} / {formatNumber(stepsGoal)}
      </button>
    </div>
  );
}

function semi(radius: number) {
  return `M ${110 - radius} 112 A ${radius} ${radius} 0 0 1 ${110 + radius} 112`;
}

function normalizeMeal(item: MealEntry) {
  return {
    calories: n(item.calories),
    protein_g: n(item.protein_g),
    carbs_g: n(item.carbs_g),
    fat_g: n(item.fat_g),
  };
}

export default function DashboardPage() {
  return (
    <Suspense>
      <DashboardInner />
    </Suspense>
  );
}
