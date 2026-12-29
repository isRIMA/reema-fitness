"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { Modal } from "@/components/ui/Modal";
import { DateStrip } from "@/components/ui/DateStrip";
import { currentUserId, n } from "@/lib/db";
import { formatArabicDate, formatNumber, monthLabel, parseISODate, toISODate, todayISO } from "@/lib/format";
import { adherencePercent, sumNutrients } from "@/lib/calc/nutrition";
import { cardioTitle } from "@/lib/cardio";
import { roundsSummary } from "@/lib/cardio-rounds";
import { MEAL_LABELS, type BodyLog, type CardioLog, type CardioRound, type DailySteps, type MealEntry, type WorkoutSession } from "@/lib/types";

export default function CalendarPage() {
  const { profile, toast } = useApp();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [logs, setLogs] = useState<BodyLog[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [cardio, setCardio] = useState<CardioLog[]>([]);
  const [rounds, setRounds] = useState<CardioRound[]>([]);
  const [steps, setSteps] = useState<DailySteps[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const from = toISODate(new Date(year, month, 1));
  const to = toISODate(new Date(year, month + 1, 0));

  async function load() {
    const supabase = createClient();
    const [mealRes, logRes, sessionRes, noteRes, cardioRes, stepsRes] = await Promise.all([
      supabase.from("meal_entries").select("*").gte("entry_date", from).lte("entry_date", to),
      supabase.from("body_logs").select("*").gte("logged_on", from).lte("logged_on", to),
      supabase.from("workout_sessions").select("*").gte("session_date", from).lte("session_date", to).eq("status", "completed"),
      supabase.from("day_notes").select("*").gte("note_date", from).lte("note_date", to),
      supabase.from("cardio_logs").select("*").gte("logged_on", from).lte("logged_on", to),
      supabase.from("daily_steps").select("*").gte("step_date", from).lte("step_date", to),
    ]);
    if (mealRes.error || logRes.error || sessionRes.error || noteRes.error || cardioRes.error || stepsRes.error) {
      toast("تعذر تحميل التقويم", "err");
      return;
    }
    setMeals((mealRes.data ?? []) as MealEntry[]);
    setLogs((logRes.data ?? []) as BodyLog[]);
    setSessions((sessionRes.data ?? []) as WorkoutSession[]);
    setCardio((cardioRes.data ?? []) as CardioLog[]);
    const cardioIds = ((cardioRes.data ?? []) as CardioLog[]).map((item) => item.id);
    if (cardioIds.length) {
      const roundRes = await supabase.from("cardio_rounds").select("*").in("cardio_log_id", cardioIds).order("sort_order");
      if (roundRes.error) {
        toast("تعذر تحميل التقويم", "err");
        return;
      }
      setRounds((roundRes.data ?? []) as CardioRound[]);
    } else {
      setRounds([]);
    }
    setSteps((stepsRes.data ?? []) as DailySteps[]);
    const map: Record<string, string> = {};
    for (const row of noteRes.data ?? []) map[row.note_date] = row.notes;
    setNotes(map);
  }

  useEffect(() => {
    if (!profile) return;
    let active = true;
    async function loadMonth() {
      await load();
      if (!active) return;
    }
    void loadMonth();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, year, month]);

  const weekStart = profile?.week_start_day ?? 6;
  const weekdayLabels = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const startPad = (first.getDay() - weekStart + 7) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const items: (string | null)[] = Array.from({ length: startPad }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) items.push(toISODate(new Date(year, month, day)));
    return items;
  }, [year, month, weekStart]);

  async function saveNote() {
    if (!selected) return;
    const supabase = createClient();
    const userId = await currentUserId();
    const { error } = await supabase.from("day_notes").upsert({ user_id: userId, note_date: selected, notes: noteDraft }, { onConflict: "user_id,note_date" });
    if (error) toast(error.message, "err");
    else {
      toast("حُفظت الملاحظة");
      void load();
    }
  }

  function shift(delta: number) {
    const date = new Date(year, month + delta, 1);
    setYear(date.getFullYear());
    setMonth(date.getMonth());
  }

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;

  const dayMeals = selected ? meals.filter((meal) => meal.entry_date === selected) : [];
  const dayTotals = sumNutrients(dayMeals.map((meal) => ({
    calories: n(meal.calories),
    protein_g: n(meal.protein_g),
    carbs_g: n(meal.carbs_g),
    fat_g: n(meal.fat_g),
  })));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button className="btn btn-ghost" onClick={() => shift(-1)}>الشهر السابق</button>
        <h1 className="text-lg font-extrabold">{monthLabel(year, month)}</h1>
        <button className="btn btn-ghost" onClick={() => shift(1)}>الشهر التالي</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {Array.from({ length: 7 }, (_, index) => weekdayLabels[(weekStart + index) % 7]).map((label) => <div key={label}>{label}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, index) => {
          if (!date) return <div key={`e-${index}`} />;
          const dayMealsForCell = meals.filter((meal) => meal.entry_date === date);
          const calories = dayMealsForCell.reduce((sum, meal) => sum + n(meal.calories), 0);
          const protein = dayMealsForCell.reduce((sum, meal) => sum + n(meal.protein_g), 0);
          const workout = sessions.some((session) => session.session_date === date);
          const didCardio = cardio.some((item) => item.logged_on === date);
          const weight = logs.some((log) => log.logged_on === date && log.weight_kg != null);
          return (
            <button
              key={date}
              onClick={() => { setSelected(date); setNoteDraft(notes[date] ?? ""); }}
              className={`min-h-20 rounded-2xl p-1 text-right text-[11px] ${date === todayISO() ? "bg-teal text-white" : "bg-elev"}`}
            >
              <div className="font-bold">{parseISODate(date).getDate()}</div>
              <div>{calories ? `${Math.round(calories)} سعرة` : "—"}</div>
              <div>ب {adherencePercent(protein, n(profile.protein_target_g))}%</div>
              <div>{workout ? "مقاومة" : ""} {didCardio ? "كارديو" : ""} {weight ? "وزن" : ""}</div>
            </button>
          );
        })}
      </div>

      <Modal open={!!selected} title={selected ? formatArabicDate(selected) : ""} onClose={() => setSelected(null)} wide>
        {selected ? (
          <div className="space-y-3">
            <DateStrip
              value={selected}
              onChange={(next) => { setSelected(next); setNoteDraft(notes[next] ?? ""); }}
              title="تفاصيل اليوم"
            />
            <p className="text-sm">السعرات {formatNumber(dayTotals.calories)} · البروتين {formatNumber(dayTotals.protein_g, 1)} غ ({adherencePercent(dayTotals.protein_g, n(profile.protein_target_g))}%)</p>
            <p className="text-sm">المقاومة: {sessions.some((session) => session.session_date === selected) ? "تم" : "لا"} · الكارديو: {cardio.some((item) => item.logged_on === selected) ? "تم" : "لا"} · الوزن: {logs.some((log) => log.logged_on === selected && log.weight_kg != null) ? "مسجّل" : "غير مسجّل"}</p>
            <p className="text-sm">الخطوات: {steps.find((row) => row.step_date === selected) ? formatNumber(n(steps.find((row) => row.step_date === selected)!.steps)) : "غير مسجّلة"}</p>
            <ul className="space-y-1 text-sm">
              {cardio.filter((item) => item.logged_on === selected).map((item) => (
                <li key={item.id}>
                  {cardioTitle(item)}
                  {roundsSummary(rounds.filter((round) => round.cardio_log_id === item.id), item)
                    ? ` · ${roundsSummary(rounds.filter((round) => round.cardio_log_id === item.id), item)}`
                    : ` · ${formatNumber(n(item.duration_minutes), 1)} دقيقة`}
                </li>
              ))}
            </ul>
            <ul className="space-y-1 text-sm">
              {dayMeals.map((meal) => (
                <li key={meal.id}>{MEAL_LABELS[meal.meal_type]} · {meal.name} · {formatNumber(n(meal.calories))} سعرة</li>
              ))}
            </ul>
            <textarea className="field" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="ملاحظات اليوم" />
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" onClick={() => void saveNote()}>حفظ الملاحظة</button>
              <Link className="btn btn-ghost" href={`/nutrition?date=${selected}`}>تعديل التغذية</Link>
              <Link className="btn btn-ghost" href={`/body?date=${selected}`}>تعديل القياسات</Link>
              <Link className="btn btn-ghost" href={`/workouts?date=${selected}`}>التمارين</Link>
              <Link className="btn btn-ghost" href={`/dashboard?date=${selected}&steps=1`}>الخطوات</Link>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
