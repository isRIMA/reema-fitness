"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { TrendChart } from "@/components/charts/TrendChart";
import { PillTabs } from "@/components/ui/PillTabs";
import { MultiArcGauge } from "@/components/ui/ArcGauge";
import { n } from "@/lib/db";
import { addDaysISO, eachDate, endOfMonth, endOfWeek, formatNumber, formatShortDate, startOfMonth, startOfWeek, todayISO } from "@/lib/format";
import { kgToDisplay, weightUnitLabel } from "@/lib/units";
import { setVolume } from "@/lib/calc/progression";
import type { WorkoutSet } from "@/lib/types";
import { sumNutrients } from "@/lib/calc/nutrition";
import { delta, formatDelta } from "@/lib/calc/compare";
import type { BodyLog, CardioLog, DailySteps, InbodyReport, MealEntry, WorkoutPlan, WorkoutPlanDay, WorkoutSession } from "@/lib/types";

export default function AnalyticsPage() {
  const { profile, toast } = useApp();
  const [mode, setMode] = useState<"week" | "month" | "custom">("week");
  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(todayISO());
  const [compareFrom, setCompareFrom] = useState("");
  const [compareTo, setCompareTo] = useState("");
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [logs, setLogs] = useState<BodyLog[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [inbody, setInbody] = useState<InbodyReport[]>([]);
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [days, setDays] = useState<WorkoutPlanDay[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [sessionExercises, setSessionExercises] = useState<{ id: string; session_id: string }[]>([]);
  const [cardio, setCardio] = useState<CardioLog[]>([]);
  const [steps, setSteps] = useState<DailySteps[]>([]);

  useEffect(() => {
    if (!profile) return;
    const supabase = createClient();
    async function load() {
      const [mealRes, logRes, sessionRes, inbodyRes, planRes, dayRes, setRes, exerciseRes, cardioRes, stepsRes] = await Promise.all([
        supabase.from("meal_entries").select("*"),
        supabase.from("body_logs").select("*").order("logged_on"),
        supabase.from("workout_sessions").select("*").eq("status", "completed"),
        supabase.from("inbody_reports").select("*").order("report_date"),
        supabase.from("workout_plans").select("*"),
        supabase.from("workout_plan_days").select("*"),
        supabase.from("workout_sets").select("*").eq("is_done", true),
        supabase.from("workout_session_exercises").select("id, session_id"),
        supabase.from("cardio_logs").select("*"),
        supabase.from("daily_steps").select("*").order("step_date"),
      ]);
      if (mealRes.error || logRes.error || sessionRes.error || inbodyRes.error || planRes.error || dayRes.error || setRes.error || exerciseRes.error || cardioRes.error || stepsRes.error) {
        toast("تعذر تحميل التحليلات", "err");
        return;
      }
      setMeals((mealRes.data ?? []) as MealEntry[]);
      setLogs((logRes.data ?? []) as BodyLog[]);
      setSessions((sessionRes.data ?? []) as WorkoutSession[]);
      setInbody((inbodyRes.data ?? []) as InbodyReport[]);
      setPlans((planRes.data ?? []) as WorkoutPlan[]);
      setDays((dayRes.data ?? []) as WorkoutPlanDay[]);
      setSets((setRes.data ?? []) as WorkoutSet[]);
      setSessionExercises((exerciseRes.data ?? []) as { id: string; session_id: string }[]);
      setCardio((cardioRes.data ?? []) as CardioLog[]);
      setSteps((stepsRes.data ?? []) as DailySteps[]);
    }
    void load();
  }, [profile, toast]);

  const range = useMemo(() => {
    if (!profile) return { from: todayISO(), to: todayISO() };
    if (mode === "week") return { from: startOfWeek(todayISO(), profile.week_start_day), to: endOfWeek(todayISO(), profile.week_start_day) };
    if (mode === "month") return { from: startOfMonth(todayISO()), to: endOfMonth(todayISO()) };
    return { from, to };
  }, [mode, profile, from, to]);

  const weekStartDay = profile?.week_start_day ?? 6;
  const stats = useMemo(() => summarize(range.from, range.to, meals, logs, sessions, inbody, plans, days, sets, sessionExercises, cardio, steps, weekStartDay), [range, meals, logs, sessions, inbody, plans, days, sets, sessionExercises, cardio, steps, weekStartDay]);
  const previousRange = useMemo(() => {
    if (mode === "week") return { from: addDaysISO(range.from, -7), to: addDaysISO(range.to, -7) };
    if (mode === "month") {
      const prev = addDaysISO(range.from, -1);
      return { from: startOfMonth(prev), to: endOfMonth(prev) };
    }
    return null;
  }, [mode, range]);
  const previousStats = previousRange ? summarize(previousRange.from, previousRange.to, meals, logs, sessions, inbody, plans, days, sets, sessionExercises, cardio, steps, weekStartDay) : null;
  const other = compareFrom && compareTo ? summarize(compareFrom, compareTo, meals, logs, sessions, inbody, plans, days, sets, sessionExercises, cardio, steps, weekStartDay) : null;
  const weightUnit = profile?.weight_unit ?? "kg";

  const daily = eachDate(range.from, range.to).map((date) => ({
    date: formatShortDate(date),
    calories: Math.round(meals.filter((meal) => meal.entry_date === date).reduce((sum, meal) => sum + n(meal.calories), 0)),
  }));
  const dailySteps = eachDate(range.from, range.to).map((date) => ({
    date: formatShortDate(date),
    steps: steps.find((row) => row.step_date === date)?.steps ?? 0,
  }));
  const weeklyCardio = weeklyCardioSeries(range.from, range.to, weekStartDay, cardio);

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-center text-lg font-extrabold">التحليلات</h1>
      <p className="text-center text-sm text-muted">النشاط</p>
      <PillTabs
        value={mode}
        onChange={setMode}
        items={[
          { id: "week", label: "أسبوعي" },
          { id: "month", label: "شهري" },
          { id: "custom", label: "فترة مخصصة" },
        ]}
      />
      <section className="card p-4">
        <MultiArcGauge
          rings={[
            { value: Math.min(100, stats.adherence), color: "var(--teal)" },
            { value: Math.min(100, profile.calorie_target ? (stats.avgCalories / profile.calorie_target) * 100 : 0), color: "var(--lime)" },
            { value: Math.min(100, stats.trainingDays * 20), color: "var(--amber)" },
          ]}
        />
      </section>
      {mode === "custom" ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <input className="field" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input className="field" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <input className="field" type="date" value={compareFrom} onChange={(e) => setCompareFrom(e.target.value)} />
        <input className="field" type="date" value={compareTo} onChange={(e) => setCompareTo(e.target.value)} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat title="متوسط السعرات" value={formatNumber(stats.avgCalories)} />
        <Stat title="متوسط البروتين" value={`${formatNumber(stats.avgProtein, 1)} غ`} />
        <Stat title="متوسط الكارب" value={`${formatNumber(stats.avgCarbs, 1)} غ`} />
        <Stat title="متوسط الدهون" value={`${formatNumber(stats.avgFat, 1)} غ`} />
        <Stat title="أيام المقاومة" value={String(stats.trainingDays)} />
        <Stat title="الالتزام بالخطة" value={`${stats.adherence}%`} />
        <Stat title="متوسط الوزن" value={stats.avgWeight == null ? "—" : `${formatNumber(kgToDisplay(stats.avgWeight, weightUnit) ?? 0, 1)} ${weightUnitLabel(weightUnit)}`} />
        <Stat title="تغير الوزن" value={formatDelta(stats.weightChange, "كغ")} />
        <Stat title="تغير الخصر" value={formatDelta(stats.waistChange, "سم")} />
        <Stat title="تغير الصدر" value={formatDelta(stats.chestChange, "سم")} />
        <Stat title="تغير العضل" value={formatDelta(stats.muscleChange, "كغ")} />
        <Stat title="تغير الدهون" value={formatDelta(stats.fatChange, "كغ")} />
        <Stat title="جلسات مقاومة مكتملة" value={String(stats.sessions)} />
        <Stat title="حجم التمرين" value={formatNumber(stats.volume)} />
        <Stat title="أيام مسجّلة غذائياً" value={String(stats.loggedDays)} />
        <Stat title="دقائق الكارديو" value={formatNumber(stats.cardioMinutes, 1)} />
        <Stat title="جلسات الكارديو" value={String(stats.cardioSessions)} />
        <Stat title="متوسط الخطوات" value={stats.avgSteps == null ? "—" : formatNumber(stats.avgSteps)} />
        <Stat title="متوسط الخطوات الأسبوعي" value={stats.weeklyAvgSteps == null ? "—" : formatNumber(stats.weeklyAvgSteps)} />
      </div>

      <section className="card p-4">
        <h2 className="mb-2 font-bold">السعرات اليومية</h2>
        <TrendChart data={daily} xKey="date" yKey="calories" kind="bar" />
      </section>

      <section className="card p-4">
        <h2 className="mb-2 font-bold">الخطوات اليومية</h2>
        <TrendChart data={dailySteps} xKey="date" yKey="steps" kind="bar" color="var(--lime-deep)" />
      </section>

      <section className="card p-4">
        <h2 className="mb-2 font-bold">دقائق الكارديو أسبوعياً</h2>
        <TrendChart data={weeklyCardio} xKey="date" yKey="minutes" kind="bar" color="var(--amber)" />
      </section>

      {previousStats && previousRange ? (
        <section className="card p-4">
          <h2 className="font-bold">{mode === "week" ? "مقارنة بالأسبوع السابق" : "مقارنة بالشهر السابق"}</h2>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <p>متوسط السعرات: {formatDelta(delta(stats.avgCalories, previousStats.avgCalories))}</p>
            <p>متوسط البروتين: {formatDelta(delta(stats.avgProtein, previousStats.avgProtein), "غ")}</p>
            <p>أيام المقاومة: {formatDelta(delta(stats.trainingDays, previousStats.trainingDays))}</p>
            <p>دقائق الكارديو: {formatDelta(delta(stats.cardioMinutes, previousStats.cardioMinutes))}</p>
            <p>جلسات الكارديو: {formatDelta(delta(stats.cardioSessions, previousStats.cardioSessions))}</p>
            <p>تغير الوزن: {formatDelta(stats.weightChange, "كغ")} مقابل {formatDelta(previousStats.weightChange, "كغ")}</p>
            <p>العضل: {formatDelta(stats.muscleChange, "كغ")} مقابل {formatDelta(previousStats.muscleChange, "كغ")}</p>
            <p>الدهون: {formatDelta(stats.fatChange, "كغ")} مقابل {formatDelta(previousStats.fatChange, "كغ")}</p>
          </div>
        </section>
      ) : null}

      {other ? (
        <section className="card p-4">
          <h2 className="font-bold">مقارنة الفترتين</h2>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <p>السعرات: {formatDelta(delta(stats.avgCalories, other.avgCalories))}</p>
            <p>البروتين: {formatDelta(delta(stats.avgProtein, other.avgProtein), "غ")}</p>
            <p>أيام المقاومة: {formatDelta(delta(stats.trainingDays, other.trainingDays))}</p>
            <p>دقائق الكارديو: {formatDelta(delta(stats.cardioMinutes, other.cardioMinutes))}</p>
            <p>متوسط الوزن: {formatDelta(delta(stats.avgWeight, other.avgWeight), "كغ")}</p>
            <p>العضل: {formatDelta(delta(stats.muscleChange?.absolute ?? null, other.muscleChange?.absolute ?? null), "كغ")}</p>
            <p>الدهون: {formatDelta(delta(stats.fatChange?.absolute ?? null, other.fatChange?.absolute ?? null), "كغ")}</p>
          </div>
        </section>
      ) : (
        <p className="text-sm text-muted">اختر بداية ونهاية فترة ثانية لمقارنة أي فترتين.</p>
      )}

      <p className="text-xs text-muted">تغير العضل والدهون يُحسب من تقارير InBody داخل الفترة، وليس من الوزن وحده. الفترة الحالية من {range.from} إلى {range.to}.</p>
    </div>
  );
}

function Stat({ title, value }: { title: string; value: string }) {
  return (
    <div className="card p-4">
      <div className="text-sm text-muted">{title}</div>
      <div className="mt-1 text-xl font-bold">{value}</div>
    </div>
  );
}

function summarize(
  from: string,
  to: string,
  meals: MealEntry[],
  logs: BodyLog[],
  sessions: WorkoutSession[],
  inbody: InbodyReport[],
  plans: WorkoutPlan[],
  days: WorkoutPlanDay[],
  sets: WorkoutSet[],
  sessionExercises: { id: string; session_id: string }[],
  cardio: CardioLog[],
  steps: DailySteps[],
  weekStartDay: number,
) {
  const rangeMeals = meals.filter((meal) => meal.entry_date >= from && meal.entry_date <= to);
  const loggedDays = new Set(rangeMeals.map((meal) => meal.entry_date)).size || 1;
  const totals = sumNutrients(rangeMeals.map((meal) => ({
    calories: n(meal.calories),
    protein_g: n(meal.protein_g),
    carbs_g: n(meal.carbs_g),
    fat_g: n(meal.fat_g),
  })));
  const rangeSessions = sessions.filter((session) => session.session_date >= from && session.session_date <= to);
  const active = plans.find((plan) => plan.is_active && !plan.archived_at);
  const planned = active ? days.filter((day) => day.plan_id === active.id && !day.is_rest).length : 0;
  const weeks = Math.max(1, Math.ceil(eachDate(from, to).length / 7));
  const expected = planned * weeks;
  const rangeLogs = logs.filter((log) => log.logged_on >= from && log.logged_on <= to && log.weight_kg != null);
  const weights = rangeLogs.map((log) => n(log.weight_kg));
  const waistLogs = logs.filter((log) => log.logged_on >= from && log.logged_on <= to && log.waist_cm != null);
  const chestLogs = logs.filter((log) => log.logged_on >= from && log.logged_on <= to && log.chest_cm != null);
  const sessionIds = new Set(rangeSessions.map((session) => session.id));
  const exerciseIds = new Set(sessionExercises.filter((item) => sessionIds.has(item.session_id)).map((item) => item.id));
  const volume = sets
    .filter((set) => exerciseIds.has(set.session_exercise_id))
    .reduce((sum, set) => sum + setVolume(set.weight_kg == null ? null : n(set.weight_kg), set.reps), 0);
  const rangeInbody = inbody.filter((report) => report.report_date >= from && report.report_date <= to);
  return {
    avgCalories: totals.calories / loggedDays,
    avgProtein: totals.protein_g / loggedDays,
    avgCarbs: totals.carbs_g / loggedDays,
    avgFat: totals.fat_g / loggedDays,
    trainingDays: new Set(rangeSessions.map((session) => session.session_date)).size,
    sessions: rangeSessions.length,
    adherence: expected ? Math.min(100, Math.round((rangeSessions.length / expected) * 100)) : 0,
    avgWeight: weights.length ? weights.reduce((a, b) => a + b, 0) / weights.length : null,
    weightChange: rangeLogs.length >= 2 ? delta(n(rangeLogs.at(-1)!.weight_kg), n(rangeLogs[0].weight_kg)) : null,
    waistChange: waistLogs.length >= 2 ? delta(n(waistLogs.at(-1)!.waist_cm), n(waistLogs[0].waist_cm)) : null,
    chestChange: chestLogs.length >= 2 ? delta(n(chestLogs.at(-1)!.chest_cm), n(chestLogs[0].chest_cm)) : null,
    volume,
    muscleChange: rangeInbody.length >= 2 ? delta(rangeInbody.at(-1)!.smm_kg, rangeInbody[0].smm_kg) : null,
    fatChange: rangeInbody.length >= 2 ? delta(rangeInbody.at(-1)!.body_fat_mass_kg, rangeInbody[0].body_fat_mass_kg) : null,
    loggedDays: new Set(rangeMeals.map((meal) => meal.entry_date)).size,
    cardioMinutes: cardio.filter((item) => item.logged_on >= from && item.logged_on <= to).reduce((sum, item) => sum + n(item.duration_minutes), 0),
    cardioSessions: cardio.filter((item) => item.logged_on >= from && item.logged_on <= to).length,
    avgSteps: averageSteps(steps.filter((row) => row.step_date >= from && row.step_date <= to)),
    weeklyAvgSteps: weeklyAverageSteps(from, to, weekStartDay, steps),
  };
}

function averageSteps(rows: DailySteps[]): number | null {
  if (!rows.length) return null;
  return rows.reduce((sum, row) => sum + n(row.steps), 0) / rows.length;
}

function weeklyAverageSteps(from: string, to: string, weekStartDay: number, steps: DailySteps[]): number | null {
  const weeks = new Map<string, number[]>();
  for (const row of steps) {
    if (row.step_date < from || row.step_date > to) continue;
    const week = startOfWeek(row.step_date, weekStartDay);
    const list = weeks.get(week) ?? [];
    list.push(n(row.steps));
    weeks.set(week, list);
  }
  if (!weeks.size) return null;
  const averages = [...weeks.values()].map((values) => values.reduce((sum, value) => sum + value, 0) / values.length);
  return averages.reduce((sum, value) => sum + value, 0) / averages.length;
}

function weeklyCardioSeries(from: string, to: string, weekStartDay: number, cardio: CardioLog[]) {
  const buckets = new Map<string, number>();
  for (const date of eachDate(from, to)) {
    const week = startOfWeek(date, weekStartDay);
    buckets.set(week, buckets.get(week) ?? 0);
  }
  for (const item of cardio) {
    if (item.logged_on < from || item.logged_on > to) continue;
    const week = startOfWeek(item.logged_on, weekStartDay);
    buckets.set(week, (buckets.get(week) ?? 0) + n(item.duration_minutes));
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, minutes]) => ({ date: formatShortDate(date), minutes: Math.round(minutes) }));
}
