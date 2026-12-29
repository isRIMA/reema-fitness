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
import { MEAL_LABELS, type BodyLog, type MealEntry, type WorkoutSession } from "@/lib/types";

export default function CalendarPage() {
  const { profile, toast } = useApp();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [logs, setLogs] = useState<BodyLog[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const from = toISODate(new Date(year, month, 1));
  const to = toISODate(new Date(year, month + 1, 0));

  async function load() {
    const supabase = createClient();
    const [mealRes, logRes, sessionRes, noteRes] = await Promise.all([
      supabase.from("meal_entries").select("*").gte("entry_date", from).lte("entry_date", to),
      supabase.from("body_logs").select("*").gte("logged_on", from).lte("logged_on", to),
      supabase.from("workout_sessions").select("*").gte("session_date", from).lte("session_date", to).eq("status", "completed"),
      supabase.from("day_notes").select("*").gte("note_date", from).lte("note_date", to),
    ]);
    if (mealRes.error || logRes.error || sessionRes.error || noteRes.error) {
      toast("تعذر تحميل التقويم", "err");
      return;
    }
    setMeals((mealRes.data ?? []) as MealEntry[]);
    setLogs((logRes.data ?? []) as BodyLog[]);
    setSessions((sessionRes.data ?? []) as WorkoutSession[]);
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
              <div>{workout ? "تمرين" : ""} {weight ? "وزن" : ""}</div>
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
            <p className="text-sm">التمرين: {sessions.some((session) => session.session_date === selected) ? "تم" : "لا"} · الوزن: {logs.some((log) => log.logged_on === selected && log.weight_kg != null) ? "مسجّل" : "غير مسجّل"}</p>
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
              <Link className="btn btn-ghost" href="/workouts">التمارين</Link>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
