"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { TrendChart } from "@/components/charts/TrendChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { CardioForm, draftFromLog } from "@/components/cardio/CardioForm";
import { draftsFromRounds, replaceCardioRounds, roundsSummary } from "@/lib/cardio-rounds";
import { currentUserId } from "@/lib/db";
import { n } from "@/lib/db";
import { cardioTitle } from "@/lib/cardio";
import { errorMessage } from "@/lib/errors";
import { addDaysISO, endOfWeek, formatArabicDate, formatNumber, formatShortDate, startOfWeek, todayISO } from "@/lib/format";
import { epley1Rm, setVolume } from "@/lib/calc/progression";
import type { CardioLog, CardioRound, Exercise, WorkoutSession, WorkoutSessionExercise, WorkoutSet } from "@/lib/types";

export default function HistoryPage() {
  const { profile, toast } = useApp();
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [exercises, setExercises] = useState<WorkoutSessionExercise[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [cardio, setCardio] = useState<CardioLog[]>([]);
  const [rounds, setRounds] = useState<CardioRound[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<CardioLog | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    const supabase = createClient();
    async function load() {
      const [sessionRes, exRes, setRes, libRes, cardioRes, roundRes] = await Promise.all([
        supabase.from("workout_sessions").select("*").eq("status", "completed").order("session_date", { ascending: false }),
        supabase.from("workout_session_exercises").select("*"),
        supabase.from("workout_sets").select("*").eq("is_done", true),
        supabase.from("exercises").select("*").order("name"),
        supabase.from("cardio_logs").select("*").order("logged_on", { ascending: false }),
        supabase.from("cardio_rounds").select("*").order("sort_order"),
      ]);
      if (sessionRes.error || exRes.error || setRes.error || libRes.error || cardioRes.error || roundRes.error) {
        toast("تعذر تحميل السجل", "err");
        return;
      }
      setSessions((sessionRes.data ?? []) as WorkoutSession[]);
      setExercises((exRes.data ?? []) as WorkoutSessionExercise[]);
      setSets((setRes.data ?? []) as WorkoutSet[]);
      setCardio((cardioRes.data ?? []) as CardioLog[]);
      setRounds((roundRes.data ?? []) as CardioRound[]);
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
  const cardioThisWeek = cardio.filter((item) => item.logged_on >= weekStart && item.logged_on <= weekEnd);
  const cardioLastWeek = cardio.filter((item) => item.logged_on >= addDaysISO(weekStart, -7) && item.logged_on < weekStart);
  const cardioMinutesThisWeek = cardioThisWeek.reduce((sum, item) => sum + n(item.duration_minutes), 0);
  const cardioMinutesLastWeek = cardioLastWeek.reduce((sum, item) => sum + n(item.duration_minutes), 0);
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
        <div className="card p-4"><div className="text-sm text-muted">جلسات المقاومة هذا الأسبوع</div><div className="text-2xl font-bold">{thisWeek}</div></div>
        <div className="card p-4"><div className="text-sm text-muted">جلسات المقاومة الأسبوع السابق</div><div className="text-2xl font-bold">{lastWeek}</div></div>
        <div className="card p-4"><div className="text-sm text-muted">كارديو هذا الأسبوع</div><div className="text-2xl font-bold">{formatNumber(cardioMinutesThisWeek, 1)} د</div><div className="text-xs text-muted">{cardioThisWeek.length} جلسة</div></div>
        <div className="card p-4"><div className="text-sm text-muted">كارديو الأسبوع السابق</div><div className="text-2xl font-bold">{formatNumber(cardioMinutesLastWeek, 1)} د</div><div className="text-xs text-muted">{cardioLastWeek.length} جلسة</div></div>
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
      <h2 className="font-bold">جلسات المقاومة</h2>
      {sessions.length === 0 ? <EmptyState title="لا توجد جلسات مقاومة مكتملة" /> : sessions.map((session) => (
        <Link key={session.id} href={`/workouts/session/${session.id}`} className="card block p-4">
          <div className="font-bold">{session.day_name}</div>
          <div className="text-sm text-muted">{formatArabicDate(session.session_date)} · {session.plan_name}</div>
        </Link>
      ))}

      <h2 className="font-bold">سجل الكارديو</h2>
      {cardio.length === 0 ? <EmptyState title="لا يوجد كارديو مسجّل" /> : cardio.map((item) => (
        <div key={item.id} className="card p-4">
          <div className="font-bold">{cardioTitle(item)}</div>
          <div className="text-sm text-muted">
            {formatArabicDate(item.logged_on)} · {formatNumber(n(item.duration_minutes), 1)} دقيقة
            {item.distance_km != null ? ` · ${formatNumber(n(item.distance_km), 2)} كم` : ""}
          </div>
          {roundsSummary(rounds.filter((round) => round.cardio_log_id === item.id), item) ? (
            <p className="mt-1 text-sm">{roundsSummary(rounds.filter((round) => round.cardio_log_id === item.id), item)}</p>
          ) : null}
          {item.notes ? <p className="mt-1 text-sm">{item.notes}</p> : null}
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-ghost px-3 py-1 text-sm" onClick={() => setEditing(item)}>تعديل</button>
            <button
              type="button"
              className="btn btn-ghost px-3 py-1 text-sm"
              onClick={() => {
                if (!confirm("حذف هذا الكارديو؟")) return;
                const supabase = createClient();
                void supabase.from("cardio_logs").delete().eq("id", item.id).then(({ error }) => {
                  if (error) toast(error.message, "err");
                  else {
                    toast("حُذف الكارديو");
                    setCardio((prev) => prev.filter((row) => row.id !== item.id));
                    setRounds((prev) => prev.filter((row) => row.cardio_log_id !== item.id));
                  }
                });
              }}
            >
              حذف
            </button>
          </div>
        </div>
      ))}

      <Modal open={!!editing} title="تعديل الكارديو" onClose={() => setEditing(null)}>
        {editing ? (
          <CardioForm
            key={editing.id}
            initial={draftFromLog(editing, draftsFromRounds(rounds.filter((round) => round.cardio_log_id === editing.id)))}
            saving={saving}
            submitLabel="حفظ التعديل"
            onSubmit={async (payload) => {
              setSaving(true);
              try {
                const supabase = createClient();
                const userId = await currentUserId();
                const { rounds: nextRounds, ...logPayload } = payload;
                const { error } = await supabase.from("cardio_logs").update(logPayload).eq("id", editing.id);
                if (error) throw error;
                await replaceCardioRounds(supabase, userId, editing.id, nextRounds);
                toast("عُدّل الكارديو");
                setCardio((prev) => prev.map((row) => (row.id === editing.id ? { ...row, ...logPayload } : row)));
                setRounds((prev) => [
                  ...prev.filter((row) => row.cardio_log_id !== editing.id),
                  ...nextRounds.map((round, index) => ({
                    id: `${editing.id}-${index}`,
                    user_id: userId,
                    cardio_log_id: editing.id,
                    sort_order: index,
                    kind: null,
                    duration_minutes: round.duration_minutes,
                    speed_kmh: null,
                    incline: null,
                    difficulty_level: round.difficulty_level,
                  })),
                ]);
                setEditing(null);
              } catch (err) {
                toast(errorMessage(err, "تعذر حفظ الكارديو"), "err");
              } finally {
                setSaving(false);
              }
            }}
          />
        ) : null}
      </Modal>
    </div>
  );
}
