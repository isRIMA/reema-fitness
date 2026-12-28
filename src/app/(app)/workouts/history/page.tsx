"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { TrendChart } from "@/components/charts/TrendChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { n } from "@/lib/db";
import { addDaysISO, endOfWeek, formatArabicDate, formatShortDate, startOfWeek, todayISO } from "@/lib/format";
import { epley1Rm, setVolume } from "@/lib/calc/progression";
import type { Exercise, WorkoutSession, WorkoutSessionExercise, WorkoutSet } from "@/lib/types";

export default function HistoryPage() {
  const { profile, toast } = useApp();
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [exercises, setExercises] = useState<WorkoutSessionExercise[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    const supabase = createClient();
    async function load() {
      const [sessionRes, exRes, setRes, libRes] = await Promise.all([
        supabase.from("workout_sessions").select("*").eq("status", "completed").order("session_date", { ascending: false }),
        supabase.from("workout_session_exercises").select("*"),
        supabase.from("workout_sets").select("*").eq("is_done", true),
        supabase.from("exercises").select("*").order("name"),
      ]);
      if (sessionRes.error || exRes.error || setRes.error || libRes.error) {
        toast("تعذر تحميل السجل", "err");
        return;
      }
      setSessions((sessionRes.data ?? []) as WorkoutSession[]);
      setExercises((exRes.data ?? []) as WorkoutSessionExercise[]);
      setSets((setRes.data ?? []) as WorkoutSet[]);
      const libs = (libRes.data ?? []) as Exercise[];
      setLibrary(libs);
      if (libs[0]) setSelected(libs[0].id);
      setLoading(false);
    }
    void load();
  }, [profile, toast]);

  const chart = useMemo(() => {
    if (!selected) return [];
    const related = exercises.filter((item) => item.exercise_id === selected);
    return related
      .map((item) => {
        const session = sessions.find((row) => row.id === item.session_id);
        const itemSets = sets.filter((set) => set.session_exercise_id === item.id);
        const best = itemSets.reduce((max, set) => Math.max(max, epley1Rm(n(set.weight_kg), set.reps ?? 0)), 0);
        const volume = itemSets.reduce((sum, set) => sum + setVolume(set.weight_kg == null ? null : n(set.weight_kg), set.reps), 0);
        const top = itemSets.reduce((max, set) => Math.max(max, n(set.weight_kg)), 0);
        return session ? { date: formatShortDate(session.session_date), oneRm: best, volume, top, raw: session.session_date } : null;
      })
      .filter((item): item is NonNullable<typeof item> => !!item)
      .sort((a, b) => a.raw.localeCompare(b.raw));
  }, [selected, exercises, sessions, sets]);

  if (!profile || loading) return <p className="py-10 text-center text-muted">جارٍ تحميل السجل...</p>;

  const weekStart = startOfWeek(todayISO(), profile.week_start_day);
  const weekEnd = endOfWeek(todayISO(), profile.week_start_day);
  const thisWeek = sessions.filter((item) => item.session_date >= weekStart && item.session_date <= weekEnd).length;
  const lastWeek = sessions.filter((item) => item.session_date >= addDaysISO(weekStart, -7) && item.session_date < weekStart).length;
  const selectedExercises = exercises.filter((ex) => ex.exercise_id === selected);
  const selectedSets = sets
    .filter((set) => selectedExercises.some((ex) => ex.id === set.session_exercise_id))
    .slice()
    .sort((a, b) => {
      const dateA = sessions.find((session) => session.id === selectedExercises.find((ex) => ex.id === a.session_exercise_id)?.session_id)?.session_date ?? "";
      const dateB = sessions.find((session) => session.id === selectedExercises.find((ex) => ex.id === b.session_exercise_id)?.session_id)?.session_date ?? "";
      return dateA.localeCompare(dateB) || a.set_number - b.set_number;
    });
  const last = selectedSets.at(-1);
  const best = selectedSets.reduce((max, set) => Math.max(max, epley1Rm(n(set.weight_kg), set.reps ?? 0)), 0);

  return (
    <div className="space-y-4">
      <Link href="/workouts" className="text-sm font-semibold text-teal">العودة للتمارين</Link>
      <h1 className="text-2xl font-bold">سجل التمارين</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-4"><div className="text-sm text-muted">هذا الأسبوع</div><div className="text-2xl font-bold">{thisWeek}</div></div>
        <div className="card p-4"><div className="text-sm text-muted">الأسبوع السابق</div><div className="text-2xl font-bold">{lastWeek}</div></div>
      </div>
      <section className="card p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">منحنى القوة</h2>
          <select className="field w-auto" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {library.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <p className="mb-2 text-sm text-muted">آخر وزن: {last?.weight_kg ?? "—"} كغ · أفضل 1RM تقديري: {best || "—"}</p>
        <TrendChart data={chart} xKey="date" yKey="oneRm" />
      </section>
      {sessions.length === 0 ? <EmptyState title="لا توجد جلسات مكتملة" /> : sessions.map((session) => (
        <Link key={session.id} href={`/workouts/session/${session.id}`} className="card block p-4">
          <div className="font-bold">{session.day_name}</div>
          <div className="text-sm text-muted">{formatArabicDate(session.session_date)} · {session.plan_name}</div>
        </Link>
      ))}
    </div>
  );
}
