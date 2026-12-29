"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { EmptyState } from "@/components/ui/EmptyState";
import { DateStrip } from "@/components/ui/DateStrip";
import { Modal } from "@/components/ui/Modal";
import { CardioForm, draftFromLog, emptyCardioDraft, type CardioDraft, type CardioSavePayload } from "@/components/cardio/CardioForm";
import { draftsFromRounds, replaceCardioRounds, roundsSummary } from "@/lib/cardio-rounds";
import { currentUserId, n } from "@/lib/db";
import { cardioTitle } from "@/lib/cardio";
import { errorMessage } from "@/lib/errors";
import { formatNumber, todayISO } from "@/lib/format";
import { applyReemaPlan, REEMA_PLAN_NAME } from "@/lib/reema-plan";
import type { CardioLog, CardioRound, WorkoutPlan, WorkoutPlanDay, WorkoutPlanExercise, WorkoutSession } from "@/lib/types";

function dayTitle(day: WorkoutPlanDay) {
  return day.short_label || day.name;
}

function WorkoutsInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const requestedDate = params.get("date");
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [days, setDays] = useState<WorkoutPlanDay[]>([]);
  const [exercises, setExercises] = useState<WorkoutPlanExercise[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [cardio, setCardio] = useState<CardioLog[]>([]);
  const [rounds, setRounds] = useState<CardioRound[]>([]);
  const [draft, setDraft] = useState<CardioDraft>(emptyCardioDraft());
  const [applying, setApplying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedDate, setSelectedDate] = useState(
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : todayISO(),
  );
  const [chooseOpen, setChooseOpen] = useState(params.get("choose") === "1");
  const [cardioOpen, setCardioOpen] = useState(false);
  const [editing, setEditing] = useState<CardioLog | null>(null);

  async function load() {
    const supabase = createClient();
    const [planRes, dayRes, exRes, sessionRes, cardioRes] = await Promise.all([
      supabase.from("workout_plans").select("*").order("created_at", { ascending: false }),
      supabase.from("workout_plan_days").select("*").order("sort_order"),
      supabase.from("workout_plan_exercises").select("*").order("sort_order"),
      supabase.from("workout_sessions").select("*").eq("session_date", selectedDate).neq("status", "cancelled"),
      supabase.from("cardio_logs").select("*").eq("logged_on", selectedDate).order("created_at"),
    ]);
    if (planRes.error || dayRes.error || exRes.error || sessionRes.error || cardioRes.error) {
      toast(planRes.error?.message || dayRes.error?.message || cardioRes.error?.message || "تعذر تحميل التمارين", "err");
      return;
    }
    const dayCardio = (cardioRes.data ?? []) as CardioLog[];
    const ids = dayCardio.map((item) => item.id);
    const roundRes = ids.length
      ? await supabase.from("cardio_rounds").select("*").in("cardio_log_id", ids).order("sort_order")
      : { data: [], error: null };
    if (roundRes.error) {
      toast(roundRes.error.message || "تعذر تحميل الجولات", "err");
      return;
    }
    setRounds((roundRes.data ?? []) as CardioRound[]);
    setPlans((planRes.data ?? []) as WorkoutPlan[]);
    setDays((dayRes.data ?? []) as WorkoutPlanDay[]);
    setExercises((exRes.data ?? []) as WorkoutPlanExercise[]);
    setSessions((sessionRes.data ?? []) as WorkoutSession[]);
    setCardio(dayCardio);
  }

  async function openNewCardio() {
    const supabase = createClient();
    const { data: last } = await supabase
      .from("cardio_logs")
      .select("*")
      .eq("cardio_type", "treadmill_intervals")
      .order("logged_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (last) {
      const { data: lastRounds } = await supabase.from("cardio_rounds").select("*").eq("cardio_log_id", last.id).order("sort_order");
      setDraft({
        ...draftFromLog(last as CardioLog, draftsFromRounds((lastRounds ?? []) as CardioRound[])),
        calories_burned: "",
        notes: "",
      });
    } else {
      setDraft(emptyCardioDraft());
    }
    setEditing(null);
    setCardioOpen(true);
  }

  function openEditCardio(item: CardioLog) {
    setEditing(item);
    setDraft(draftFromLog(item, draftsFromRounds(rounds.filter((round) => round.cardio_log_id === item.id))));
    setCardioOpen(true);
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

  async function saveCardio(payload: CardioSavePayload) {
    setSaving(true);
    try {
      const supabase = createClient();
      const userId = await currentUserId();
      const { rounds: nextRounds, ...logPayload } = payload;
      let logId = editing?.id ?? "";
      if (editing) {
        const { error } = await supabase.from("cardio_logs").update(logPayload).eq("id", editing.id);
        if (error) throw error;
        toast("عُدّل الكارديو");
      } else {
        const { data, error } = await supabase.from("cardio_logs").insert({
          ...logPayload,
          user_id: userId,
          logged_on: selectedDate,
        }).select("id").single();
        if (error || !data) throw error ?? new Error("تعذر حفظ الكارديو");
        logId = data.id as string;
        toast("حُفظ الكارديو");
      }
      await replaceCardioRounds(supabase, userId, logId, nextRounds);
      setCardioOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      toast(errorMessage(err, "تعذر حفظ الكارديو"), "err");
    } finally {
      setSaving(false);
    }
  }

  async function removeCardio(id: string) {
    if (!confirm("حذف هذا الكارديو؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("cardio_logs").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else {
      toast("حُذف الكارديو");
      await load();
    }
  }

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;

  return (
    <div className="space-y-4">
      <DateStrip value={selectedDate} onChange={setSelectedDate} title="تمرين اليوم" />
      <div className="flex flex-wrap justify-center gap-2">
        <Link className="btn btn-ghost" href="/workouts/plans">الخطط</Link>
        <Link className="btn btn-ghost" href="/workouts/exercises">مكتبة التمارين</Link>
        <Link className="btn btn-ghost" href="/workouts/history">السجل</Link>
      </div>

      <section className="grid grid-cols-2 gap-3">
        <button type="button" className="hero-teal min-h-24 text-right" onClick={() => setChooseOpen(false)}>
          <div className="relative z-10 text-sm text-white/80">المقاومة</div>
          <div className="relative z-10 mt-1 text-xl font-extrabold">تمرين مقاومة</div>
          <div className="relative z-10 mt-1 text-sm text-white/85">الحصص الحالية كما هي</div>
        </button>
        <button
          type="button"
          className="min-h-24 rounded-[28px] bg-lime p-4 text-right text-[#1e2a32]"
          onClick={() => {
            void openNewCardio();
          }}
        >
          <div className="text-sm">بعد المقاومة أو وحدها</div>
          <div className="mt-1 text-xl font-extrabold">تمرين كارديو</div>
          <div className="mt-1 text-sm">مشي، جري، دراجة وغيرها</div>
        </button>
      </section>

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
          <h2 className="font-bold">جلسات المقاومة اليوم</h2>
          <div className="mt-2 space-y-2">
            {sessions.map((session) => (
              <Link key={session.id} href={`/workouts/session/${session.id}`} className="block rounded-2xl bg-bg px-3 py-3">
                {session.day_name} · {session.status === "completed" ? "مكتملة" : "قيد التنفيذ"}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">كارديو اليوم</h2>
          <button
            type="button"
            className="btn btn-lime px-3 py-1 text-sm"
            onClick={() => {
              void openNewCardio();
            }}
          >
            إضافة كارديو
          </button>
        </div>
        {cardio.length === 0 ? (
          <p className="mt-3 text-sm text-muted">لا يوجد كارديو في هذا اليوم. يمكن إضافته مع جلسة المقاومة.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {cardio.map((item) => (
              <div key={item.id} className="rounded-2xl bg-bg px-3 py-3">
                <div className="font-bold">{cardioTitle(item)}</div>
                <div className="text-sm text-muted">
                  {formatNumber(n(item.duration_minutes), 1)} دقيقة
                  {item.distance_km != null ? ` · ${formatNumber(n(item.distance_km), 2)} كم` : ""}
                  {item.calories_burned != null ? ` · ${formatNumber(n(item.calories_burned))} سعرة` : ""}
                  {item.incline_or_speed ? ` · ${item.incline_or_speed}` : ""}
                </div>
                {roundsSummary(rounds.filter((round) => round.cardio_log_id === item.id)) ? (
                  <div className="mt-1 text-sm">{roundsSummary(rounds.filter((round) => round.cardio_log_id === item.id))}</div>
                ) : null}
                {item.notes ? <div className="mt-1 text-sm">{item.notes}</div> : null}
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost px-3 py-1 text-sm"
                    onClick={() => openEditCardio(item)}
                  >
                    تعديل
                  </button>
                  <button type="button" className="btn btn-ghost px-3 py-1 text-sm" onClick={() => void removeCardio(item.id)}>
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-xs text-muted">
        صور التمارين من مصادر مرخّصة.{" "}
        <Link className="font-semibold text-teal" href="/workouts/credits">نسب الصور</Link>
      </p>

      <Modal open={chooseOpen} title="إضافة تمرين" onClose={() => setChooseOpen(false)}>
        <div className="grid gap-3">
          <button type="button" className="btn btn-primary w-full" onClick={() => setChooseOpen(false)}>
            تمرين مقاومة
          </button>
          <button
            type="button"
            className="btn btn-lime w-full"
            onClick={() => {
              setChooseOpen(false);
              void openNewCardio();
            }}
          >
            تمرين كارديو
          </button>
        </div>
      </Modal>

      <Modal
        open={cardioOpen}
        title={editing ? "تعديل الكارديو" : "إضافة كارديو"}
        onClose={() => {
          setCardioOpen(false);
          setEditing(null);
        }}
      >
        <CardioForm
          key={`${editing?.id ?? "new"}-${draft.rounds.length}-${draft.cardio_type}`}
          initial={draft}
          saving={saving}
          submitLabel={editing ? "حفظ التعديل" : "حفظ الكارديو"}
          onSubmit={saveCardio}
        />
      </Modal>
    </div>
  );
}

export default function WorkoutsPage() {
  return (
    <Suspense fallback={<p className="py-10 text-center text-muted">جارٍ التحميل...</p>}>
      <WorkoutsInner />
    </Suspense>
  );
}
