"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { TrendChart } from "@/components/charts/TrendChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { DateStrip } from "@/components/ui/DateStrip";
import { Modal } from "@/components/ui/Modal";
import { StepsForm } from "@/components/steps/StepsForm";
import { ArcGauge, MultiArcGauge } from "@/components/ui/ArcGauge";
import { Bell, Flame, Footprints } from "lucide-react";
import { adherencePercent, remaining, sumNutrients } from "@/lib/calc/nutrition";
import { addDaysISO, endOfWeek, formatArabicDate, formatNumber, formatShortDate, startOfWeek, todayISO } from "@/lib/format";
import { kgToDisplay, weightUnitLabel } from "@/lib/units";
import { currentUserId, n } from "@/lib/db";
import { stepsGoal, stepsPercent } from "@/lib/cardio";
import type { BodyLog, CardioLog, DailySteps, InbodyReport, MealEntry, WorkoutSession } from "@/lib/types";
import { errorMessage } from "@/lib/errors";

function DashboardInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [weekMeals, setWeekMeals] = useState<MealEntry[]>([]);
  const [prevMeals, setPrevMeals] = useState<MealEntry[]>([]);
  const [monthMeals, setMonthMeals] = useState<MealEntry[]>([]);
  const [logs, setLogs] = useState<BodyLog[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [sessionVolume, setSessionVolume] = useState<{ date: string; volume: number }[]>([]);
  const [inbody, setInbody] = useState<InbodyReport[]>([]);
  const [cardio, setCardio] = useState<CardioLog[]>([]);
  const [stepsRow, setStepsRow] = useState<DailySteps | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSteps, setSavingSteps] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(params.get("steps") === "1");
  const requestedDate = params.get("date");
  const [selectedDate, setSelectedDate] = useState(
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : todayISO(),
  );
  const today = selectedDate;

  useEffect(() => {
    if (!profile) return;
    const supabase = createClient();
    const weekStart = startOfWeek(today, profile.week_start_day);
    const weekEnd = endOfWeek(today, profile.week_start_day);
    const prevStart = addDaysISO(weekStart, -7);
    const prevEnd = addDaysISO(weekStart, -1);
    const from = addDaysISO(today, -55);

    async function load() {
      try {
        const [mealRes, weekRes, prevRes, monthRes, logRes, sessionRes, inbodyRes, cardioRes, stepsRes] = await Promise.all([
          supabase.from("meal_entries").select("*").eq("entry_date", today),
          supabase.from("meal_entries").select("*").gte("entry_date", weekStart).lte("entry_date", weekEnd),
          supabase.from("meal_entries").select("*").gte("entry_date", prevStart).lte("entry_date", prevEnd),
          supabase.from("meal_entries").select("*").gte("entry_date", from).lte("entry_date", today),
          supabase.from("body_logs").select("*").order("logged_on", { ascending: true }),
          supabase.from("workout_sessions").select("*").gte("session_date", from).eq("status", "completed"),
          supabase.from("inbody_reports").select("*").order("report_date", { ascending: true }),
          supabase.from("cardio_logs").select("*").gte("logged_on", prevStart).lte("logged_on", weekEnd),
          supabase.from("daily_steps").select("*").eq("step_date", today).maybeSingle(),
        ]);
        for (const res of [mealRes, weekRes, prevRes, monthRes, logRes, sessionRes, inbodyRes, cardioRes, stepsRes]) {
          if (res.error) throw res.error;
        }
        setMeals((mealRes.data ?? []) as MealEntry[]);
        setWeekMeals((weekRes.data ?? []) as MealEntry[]);
        setPrevMeals((prevRes.data ?? []) as MealEntry[]);
        setMonthMeals((monthRes.data ?? []) as MealEntry[]);
        setLogs((logRes.data ?? []) as BodyLog[]);
        const completed = (sessionRes.data ?? []) as WorkoutSession[];
        setSessions(completed);
        setInbody((inbodyRes.data ?? []) as InbodyReport[]);
        setCardio((cardioRes.data ?? []) as CardioLog[]);
        setStepsRow((stepsRes.data as DailySteps | null) ?? null);
        const sessionIds = completed.map((session) => session.id);
        if (sessionIds.length) {
          const { data: exerciseRows } = await supabase.from("workout_session_exercises").select("id, session_id").in("session_id", sessionIds);
          const exerciseIds = (exerciseRows ?? []).map((row) => row.id as string);
          const { data: setRows } = exerciseIds.length
            ? await supabase.from("workout_sets").select("session_exercise_id, weight_kg, reps, is_done").in("session_exercise_id", exerciseIds).eq("is_done", true)
            : { data: [] };
          const volumeBySession = new Map<string, number>();
          for (const row of exerciseRows ?? []) {
            const volume = (setRows ?? [])
              .filter((set) => set.session_exercise_id === row.id)
              .reduce((sum, set) => sum + n(set.weight_kg) * n(set.reps), 0);
            volumeBySession.set(row.session_id as string, (volumeBySession.get(row.session_id as string) ?? 0) + volume);
          }
          setSessionVolume(
            completed
              .slice()
              .sort((a, b) => a.session_date.localeCompare(b.session_date))
              .map((session) => ({ date: formatShortDate(session.session_date), volume: Math.round(volumeBySession.get(session.id) ?? 0) })),
          );
        } else {
          setSessionVolume([]);
        }
      } catch (err) {
        toast(errorMessage(err, "تعذر تحميل لوحة التحكم"), "err");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [profile, toast, today]);

  const todayTotals = useMemo(() => sumNutrients(meals.map(normalizeMeal)), [meals]);
  const weekTotals = useMemo(() => sumNutrients(weekMeals.map(normalizeMeal)), [weekMeals]);
  const prevTotals = useMemo(() => sumNutrients(prevMeals.map(normalizeMeal)), [prevMeals]);

  if (!profile || loading) {
    return <p className="py-10 text-center text-muted">جارٍ تحميل لوحة التحكم...</p>;
  }

  const weekStart = startOfWeek(today, profile.week_start_day);
  const weekEnd = endOfWeek(today, profile.week_start_day);
  const weekSessions = sessions.filter((s) => s.session_date >= weekStart && s.session_date <= weekEnd);
  const prevWeekSessions = sessions.filter((s) => s.session_date >= addDaysISO(weekStart, -7) && s.session_date < weekStart);
  const weekCardio = cardio.filter((item) => item.logged_on >= weekStart && item.logged_on <= weekEnd);
  const prevWeekCardio = cardio.filter((item) => item.logged_on >= addDaysISO(weekStart, -7) && item.logged_on < weekStart);
  const weekCardioMinutes = weekCardio.reduce((sum, item) => sum + n(item.duration_minutes), 0);
  const prevCardioMinutes = prevWeekCardio.reduce((sum, item) => sum + n(item.duration_minutes), 0);
  const daySteps = stepsRow ? n(stepsRow.steps) : 0;
  const goal = stepsGoal(profile.steps_goal);
  const stepsPct = stepsPercent(daySteps, goal);
  const lastWeight = [...logs].reverse().find((log) => log.weight_kg != null);
  const lastMeasure = logs.at(-1);
  const unit = profile.weight_unit;

  const calorieDays = last30Calories(monthMeals, today);
  const weightSeries = logs
    .filter((log) => log.weight_kg != null)
    .slice(-30)
    .map((log) => ({
      date: formatShortDate(log.logged_on),
      weight: kgToDisplay(n(log.weight_kg), unit),
    }));

  const proteinByDay = averageProteinByWeek(monthMeals, profile.week_start_day);
  const adherence = [
    { name: "سعرات", value: adherencePercent(todayTotals.calories, profile.calorie_target) },
    { name: "بروتين", value: adherencePercent(todayTotals.protein_g, n(profile.protein_target_g)) },
    { name: "كارب", value: adherencePercent(todayTotals.carbs_g, n(profile.carbs_target_g)) },
    { name: "دهون", value: adherencePercent(todayTotals.fat_g, n(profile.fat_target_g)) },
  ];

  const workoutTrend = sessionVolume.slice(-12);

  const calorieDelta = weekTotals.calories - prevTotals.calories;
  const workoutDelta = weekSessions.length - prevWeekSessions.length;

  const caloriePct = adherencePercent(todayTotals.calories, profile.calorie_target);
  const proteinPct = adherencePercent(todayTotals.protein_g, n(profile.protein_target_g));
  const workoutPct = Math.min(100, weekSessions.length * 25);

  return (
    <div className="space-y-4">
      <section className="hero-teal">
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <div className="text-sm text-white/85">أهلاً {profile.display_name || "ريما"}</div>
            <h1 className="mt-2 text-3xl font-extrabold">استمري بالتقدم!</h1>
            <p className="mt-1 text-sm text-white/85">واصل التقدم · ملخص يومك من بياناتك المسجّلة فقط.</p>
          </div>
          <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
            <Bell size={18} />
            <span className="absolute end-2 top-2 h-2 w-2 rounded-full bg-amber" />
          </div>
        </div>
        <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 text-center">
          <HeroStat label="المستهلك" value={formatNumber(todayTotals.calories, 1)} />
          <HeroStat label="الهدف" value={formatNumber(profile.calorie_target)} />
          <HeroStat label="المتبقي" value={formatNumber(remaining(todayTotals.calories, profile.calorie_target), 1)} />
        </div>
      </section>

      <DateStrip value={selectedDate} onChange={setSelectedDate} title="يومك" />

      <section className="card p-4">
        <ArcGauge value={caloriePct} label={`${caloriePct}%`} sub="من هدف السعرات" />
        <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
          <MiniStat icon={<Flame size={14} className="text-amber" />} label="السعرات" value={`${formatNumber(todayTotals.calories, 1)} / ${formatNumber(profile.calorie_target)}`} />
          <MiniStat icon={<Footprints size={14} className="text-lime-deep" />} label="البروتين" value={`${formatNumber(todayTotals.protein_g, 1)} / ${formatNumber(n(profile.protein_target_g))}`} />
          <MiniStat icon={<Flame size={14} className="text-teal" />} label="مقاومة" value={`${weekSessions.length} / ${Math.max(weekSessions.length, prevWeekSessions.length, 1)}`} />
        </div>
      </section>

      <section className="card p-4">
        <MultiArcGauge
          rings={[
            { value: caloriePct, color: "var(--teal)" },
            { value: proteinPct, color: "var(--lime)" },
            { value: workoutPct, color: "var(--amber)" },
          ]}
        />
        <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
          <MiniStat icon={<Flame size={14} className="text-teal" />} label="السعرات" value={`${formatNumber(todayTotals.calories, 0)} / ${formatNumber(profile.calorie_target)}`} />
          <MiniStat icon={<Flame size={14} className="text-lime-deep" />} label="البروتين" value={`${formatNumber(todayTotals.protein_g, 1)} / ${formatNumber(n(profile.protein_target_g))}`} />
          <MiniStat icon={<Footprints size={14} className="text-amber" />} label="جلسات المقاومة" value={`${weekSessions.length}`} />
        </div>
      </section>

      <button
        type="button"
        className="flex w-full items-center justify-between rounded-[28px] bg-teal px-4 py-3 text-right text-white"
        onClick={() => setStepsOpen(true)}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-lime text-[#1e2a32]">
            <Footprints size={20} />
          </div>
          <div>
            <div className="stat-number text-[1.6rem]">{formatNumber(daySteps)}</div>
            <div className="text-xs text-white/80">خطوات · الهدف {formatNumber(goal)}</div>
          </div>
        </div>
        <ProgressRing value={stepsPct} label={`${stepsPct}%`} size={64} stroke={7} />
      </button>

      <section className="flex items-center justify-between rounded-[28px] bg-teal px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-lime text-[#1e2a32]">
            <Flame size={20} />
          </div>
          <div>
            <div className="stat-number text-[1.6rem]">{formatNumber(todayTotals.calories, 0)}</div>
            <div className="text-xs text-white/80">سعرة اليوم</div>
          </div>
        </div>
        <ProgressRing value={caloriePct} label={`${caloriePct}%`} size={64} stroke={7} />
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="card-grey p-4">
          <div className="text-sm text-muted">السعرات</div>
          <div className="stat-number mt-2">{formatNumber(todayTotals.calories, 0)}</div>
          <div className="mt-1 text-xs text-muted">kcal · {formatArabicDate(selectedDate, false)}</div>
        </div>
        <div className="card-grey p-4">
          <div className="text-sm text-muted">الوزن</div>
          <div className="stat-number mt-2">{lastWeight ? formatNumber(kgToDisplay(n(lastWeight.weight_kg), unit) ?? 0, 1) : "—"}</div>
          <div className="mt-1 text-xs text-muted">{weightUnitLabel(unit)} · آخر قياس</div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-[24px] bg-teal p-4 text-white">
          <div className="flex items-center gap-2 text-sm text-white/80"><Flame size={14} /> هذا الأسبوع</div>
          <div className="stat-number mt-2">{formatNumber(weekTotals.calories, 0)}</div>
        </div>
        <div className="rounded-[24px] bg-lime p-4 text-[#1e2a32]">
          <div className="flex items-center gap-2 text-sm"><Flame size={14} /> الأسبوع السابق</div>
          <div className="stat-number mt-2">{formatNumber(prevTotals.calories, 0)}</div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MacroCard title="البروتين" consumed={todayTotals.protein_g} target={n(profile.protein_target_g)} unit="غ" />
        <MacroCard title="الكربوهيدرات" consumed={todayTotals.carbs_g} target={n(profile.carbs_target_g)} unit="غ" />
        <MacroCard title="الدهون" consumed={todayTotals.fat_g} target={n(profile.fat_target_g)} unit="غ" />
        <div className="card flex items-center justify-between p-4">
          <div>
            <div className="text-sm text-muted">جلسات المقاومة هذا الأسبوع</div>
            <div className="mt-1 text-2xl font-bold">{weekSessions.length}</div>
            <div className="text-xs text-muted">مقابل {prevWeekSessions.length} الأسبوع السابق</div>
          </div>
          <ProgressRing value={Math.min(100, weekSessions.length * 20)} label={String(weekSessions.length)} sub="جلسة" />
        </div>
      </section>

      <section className="card flex items-center justify-between p-4">
        <div>
          <div className="text-sm text-muted">دقائق الكارديو هذا الأسبوع</div>
          <div className="mt-1 text-2xl font-bold">{formatNumber(weekCardioMinutes, 1)}</div>
          <div className="text-xs text-muted">{weekCardio.length} جلسة كارديو · مقابل {formatNumber(prevCardioMinutes, 1)} دقيقة الأسبوع السابق</div>
        </div>
        <ProgressRing value={Math.min(100, weekCardioMinutes)} label={String(Math.round(weekCardioMinutes))} sub="دقيقة" />
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <InfoCard
          title="آخر وزن"
          value={
            lastWeight
              ? `${formatNumber(kgToDisplay(n(lastWeight.weight_kg), unit) ?? 0, 1)} ${weightUnitLabel(unit)}`
              : "لا يوجد"
          }
          hint={lastWeight ? formatArabicDate(lastWeight.logged_on, false) : "سجّل قياساً من صفحة الجسم"}
        />
        <InfoCard
          title="آخر تحديث للقياسات"
          value={lastMeasure ? formatArabicDate(lastMeasure.logged_on, false) : "لا يوجد"}
          hint={lastMeasure?.notes || "لم تُسجَّل ملاحظات"}
        />
        <InfoCard
          title="مقارنة الأسبوع"
          value={`${calorieDelta >= 0 ? "+" : ""}${formatNumber(calorieDelta)} سعرة`}
          hint={`جلسات المقاومة: ${workoutDelta >= 0 ? "+" : ""}${workoutDelta} عن الأسبوع السابق`}
        />
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <ChartCard title="تطور الوزن" href="/body">
          <TrendChart data={weightSeries} xKey="date" yKey="weight" />
        </ChartCard>
        <ChartCard title="السعرات اليومية" href="/nutrition">
          <TrendChart data={calorieDays} xKey="date" yKey="calories" kind="bar" color="var(--lime-deep)" />
        </ChartCard>
        <ChartCard title="متوسط البروتين الأسبوعي" href="/analytics">
          <TrendChart data={proteinByDay} xKey="date" yKey="protein" />
        </ChartCard>
        <ChartCard title="الالتزام بأهداف اليوم" href="/nutrition">
          <TrendChart data={adherence} xKey="name" yKey="value" kind="bar" />
        </ChartCard>
        <ChartCard title="أداء التمارين" href="/workouts/history">
          {workoutTrend.length ? (
            <TrendChart data={workoutTrend} xKey="date" yKey="volume" />
          ) : (
            <EmptyState title="لا توجد جلسات مكتملة بعد" hint="ابدأ تمرين اليوم من صفحة التمارين" />
          )}
        </ChartCard>
        <div className="card p-4">
          <h2 className="font-bold">آخر تقرير InBody</h2>
          {inbody.length ? (
            <div className="mt-3 space-y-1 text-sm">
              <p>التاريخ: {formatArabicDate(inbody.at(-1)!.report_date, false)}</p>
              <p>العضل: {inbody.at(-1)!.smm_kg ?? "—"} كغ</p>
              <p>الدهون: {inbody.at(-1)!.body_fat_mass_kg ?? "—"} كغ</p>
              <Link href="/inbody" className="inline-block pt-2 font-semibold text-teal">
                عرض التقارير
              </Link>
            </div>
          ) : (
            <EmptyState title="لا توجد تقارير بعد" />
          )}
        </div>
      </section>

      <Modal open={stepsOpen} title="خطوات اليوم" onClose={() => setStepsOpen(false)}>
        <DateStrip value={selectedDate} onChange={setSelectedDate} title="يوم الخطوات" />
        <div className="mt-3">
          <StepsForm
            key={`${selectedDate}-${stepsRow?.steps ?? "empty"}`}
            initial={stepsRow ? n(stepsRow.steps) : null}
            goal={goal}
            saving={savingSteps}
            onSubmit={async (steps) => {
              setSavingSteps(true);
              try {
                const supabase = createClient();
                const userId = await currentUserId();
                const { error } = await supabase.from("daily_steps").upsert(
                  { user_id: userId, step_date: selectedDate, steps },
                  { onConflict: "user_id,step_date" },
                );
                if (error) throw error;
                toast("حُفظت الخطوات");
                setStepsOpen(false);
                const { data, error: readError } = await supabase.from("daily_steps").select("*").eq("step_date", selectedDate).maybeSingle();
                if (readError) throw readError;
                setStepsRow((data as DailySteps | null) ?? null);
              } catch (err) {
                toast(errorMessage(err, "تعذر حفظ الخطوات"), "err");
              } finally {
                setSavingSteps(false);
              }
            }}
          />
        </div>
      </Modal>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="py-10 text-center text-muted">جارٍ تحميل لوحة التحكم...</p>}>
      <DashboardInner />
    </Suspense>
  );
}

function normalizeMeal(meal: MealEntry) {
  return {
    calories: n(meal.calories),
    protein_g: n(meal.protein_g),
    carbs_g: n(meal.carbs_g),
    fat_g: n(meal.fat_g),
  };
}

function last30Calories(meals: MealEntry[], today: string) {
  const map = new Map<string, number>();
  for (const meal of meals) {
    map.set(meal.entry_date, (map.get(meal.entry_date) ?? 0) + n(meal.calories));
  }
  const days = [];
  for (let i = 29; i >= 0; i -= 1) {
    const date = addDaysISO(today, -i);
    days.push({ date: formatShortDate(date), calories: Math.round(map.get(date) ?? 0) });
  }
  return days;
}

function averageProteinByWeek(meals: MealEntry[], weekStartDay: number) {
  const daily = new Map<string, number>();
  for (const meal of meals) {
    daily.set(meal.entry_date, (daily.get(meal.entry_date) ?? 0) + n(meal.protein_g));
  }
  const weeks = new Map<string, { sum: number; days: number }>();
  for (const [date, protein] of daily) {
    const week = startOfWeek(date, weekStartDay);
    const current = weeks.get(week) ?? { sum: 0, days: 0 };
    current.sum += protein;
    current.days += 1;
    weeks.set(week, current);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date: formatShortDate(date), protein: Math.round(value.sum / value.days) }));
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-center gap-1 text-muted">{icon}{label}</div>
      <div className="font-extrabold text-ink" dir="ltr">{value}</div>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/12 px-2 py-3">
      <div className="text-xs text-white/75">{label}</div>
      <div className="text-lg font-bold">{value}</div>
    </div>
  );
}

function MacroCard({ title, consumed, target, unit }: { title: string; consumed: number; target: number; unit: string }) {
  return (
    <div className="card p-4">
      <div className="text-sm text-muted">{title}</div>
      <div className="mt-1 text-xl font-bold">
        <span dir="ltr">{formatNumber(consumed, 1)} / {formatNumber(target, 0)}</span> {unit}
      </div>
      <div className="mt-1 text-xs text-muted">المتبقي {formatNumber(remaining(consumed, target), 1)} {unit}</div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-lime-deep" style={{ width: `${adherencePercent(consumed, target)}%` }} />
      </div>
    </div>
  );
}

function InfoCard({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <div className="card p-4">
      <div className="text-sm text-muted">{title}</div>
      <div className="mt-1 text-lg font-bold">{value}</div>
      <div className="mt-1 text-xs text-muted">{hint}</div>
    </div>
  );
}

function ChartCard({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-bold">{title}</h2>
        <Link href={href} className="text-sm font-semibold text-teal">
          التفاصيل
        </Link>
      </div>
      {children}
    </div>
  );
}
