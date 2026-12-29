"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { EmptyState } from "@/components/ui/EmptyState";
import { DateStrip } from "@/components/ui/DateStrip";
import { Modal } from "@/components/ui/Modal";
import { MachineCardioForm, machineKindFromLog, type MachineKind, type MachineSavePayload } from "@/components/cardio/MachineCardioForm";
import { draftsFromRounds, replaceCardioRounds, roundsSummary } from "@/lib/cardio-rounds";
import { currentUserId, n } from "@/lib/db";
import { cardioTitle } from "@/lib/cardio";
import { errorMessage } from "@/lib/errors";
import { endOfWeek, formatArabicDate, formatNumber, startOfWeek, todayISO } from "@/lib/format";
import type { CardioLog, CardioRound, WorkoutPlan, WorkoutPlanDay, WorkoutSession } from "@/lib/types";

const SESSION_ORDER = [
  { label: "علوي 1", image: "/cards/upper-1.png" },
  { label: "سفلي 1", image: "/cards/lower-1.png" },
  { label: "علوي 2", image: "/cards/upper-2.png" },
  { label: "سفلي 2", image: "/cards/lower-2.png" },
] as const;

const CARDIO_CARDS: { kind: MachineKind; label: string; image: string }[] = [
  { kind: "treadmill", label: "جهاز السير", image: "/cards/treadmill.png" },
  { kind: "elliptical", label: "الأوبتكال", image: "/cards/elliptical.png" },
  { kind: "jump_rope", label: "نط حبل", image: "/cards/jump-rope.png" },
  { kind: "stairs", label: "الدرج", image: "/cards/stairs.png" },
];

type Tab = "cardio" | "strength" | "log";

function dayLabel(day: WorkoutPlanDay) {
  return day.short_label || day.name;
}

function WorkoutsInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const initialTab = params.get("tab");
  const [tab, setTab] = useState<Tab>(initialTab === "cardio" || initialTab === "log" ? initialTab : "strength");
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [days, setDays] = useState<WorkoutPlanDay[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [cardio, setCardio] = useState<CardioLog[]>([]);
  const [rounds, setRounds] = useState<CardioRound[]>([]);
  const [logDate, setLogDate] = useState(todayISO());
  const [machine, setMachine] = useState<MachineKind | null>(null);
  const [editing, setEditing] = useState<CardioLog | null>(null);
  const [detail, setDetail] = useState<{ kind: "session"; session: WorkoutSession } | { kind: "cardio"; log: CardioLog } | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const supabase = createClient();
    const [planRes, dayRes, sessionRes, cardioRes, roundRes] = await Promise.all([
      supabase.from("workout_plans").select("*").order("created_at", { ascending: false }),
      supabase.from("workout_plan_days").select("*").order("sort_order"),
      supabase.from("workout_sessions").select("*").neq("status", "cancelled").order("session_date", { ascending: false }),
      supabase.from("cardio_logs").select("*").order("logged_on", { ascending: false }).order("created_at", { ascending: false }),
      supabase.from("cardio_rounds").select("*").order("sort_order"),
    ]);
    if (planRes.error || dayRes.error || sessionRes.error || cardioRes.error || roundRes.error) {
      toast(planRes.error?.message || sessionRes.error?.message || cardioRes.error?.message || "تعذر تحميل التمارين", "err");
      return;
    }
    setPlans((planRes.data ?? []) as WorkoutPlan[]);
    setDays((dayRes.data ?? []) as WorkoutPlanDay[]);
    setSessions((sessionRes.data ?? []) as WorkoutSession[]);
    setCardio((cardioRes.data ?? []) as CardioLog[]);
    setRounds((roundRes.data ?? []) as CardioRound[]);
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
  }, [profile?.id]);

  const active = plans.find((plan) => plan.is_active && !plan.archived_at) ?? null;
  const weekStart = profile ? startOfWeek(todayISO(), profile.week_start_day) : todayISO();
  const weekEnd = profile ? endOfWeek(todayISO(), profile.week_start_day) : todayISO();

  const strengthCards = useMemo(() => {
    const planDays = active ? days.filter((day) => day.plan_id === active.id) : [];
    const cards = SESSION_ORDER.map((item) => {
      const day = planDays.find((planDay) => dayLabel(planDay) === item.label) ?? null;
      const done = Boolean(day && sessions.some((session) => session.plan_day_id === day.id && session.status === "completed" && session.session_date >= weekStart && session.session_date <= weekEnd));
      return { ...item, day, done };
    });
    return [...cards.filter((card) => !card.done), ...cards.filter((card) => card.done)];
  }, [active, days, sessions, weekStart, weekEnd]);

  const logItems = useMemo(() => {
    const strength = sessions
      .filter((session) => session.status === "completed" && session.session_date === logDate)
      .map((session) => ({
        id: session.id,
        kind: "session" as const,
        title: session.day_name || "مقاومة",
        date: session.session_date,
        calories: null as number | null,
        session,
      }));
    const cardioItems = cardio
      .filter((item) => item.logged_on === logDate)
      .map((item) => ({
        id: item.id,
        kind: "cardio" as const,
        title: displayCardioName(item),
        date: item.logged_on,
        calories: item.calories_burned == null ? null : n(item.calories_burned),
        log: item,
      }));
    return [...strength, ...cardioItems];
  }, [sessions, cardio, logDate]);

  async function saveMachine(payload: MachineSavePayload) {
    setSaving(true);
    try {
      const supabase = createClient();
      const userId = await currentUserId();
      const row = {
        cardio_type: payload.cardio_type,
        custom_name: null,
        duration_minutes: payload.duration_minutes,
        distance_km: payload.distance_km,
        calories_burned: payload.calories_burned,
        floors_climbed: payload.floors_climbed,
        jump_count: payload.jump_count,
        incline_or_speed: null,
        notes: null,
      };
      let logId = editing?.id ?? "";
      if (editing) {
        const { error } = await supabase.from("cardio_logs").update(row).eq("id", editing.id);
        if (error) throw error;
        toast("عُدّل الكارديو");
      } else {
        const { data, error } = await supabase.from("cardio_logs").insert({
          ...row,
          user_id: userId,
          logged_on: todayISO(),
        }).select("id").single();
        if (error || !data) throw error ?? new Error("تعذر حفظ الكارديو");
        logId = data.id as string;
        toast("حُفظ الكارديو");
      }
      await replaceCardioRounds(supabase, userId, logId, payload.rounds);
      setMachine(null);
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
      setDetail(null);
      await load();
    }
  }

  async function removeSession(id: string) {
    if (!confirm("حذف هذه الجلسة؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("workout_sessions").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else {
      toast("حُذفت الجلسة");
      setDetail(null);
      await load();
    }
  }

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 rounded-full bg-card p-1">
        {([
          ["cardio", "كارديو"],
          ["strength", "مقاومة"],
          ["log", "السجل"],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`rounded-full py-2 text-sm font-extrabold ${tab === id ? "bg-teal text-white" : "text-muted"}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "strength" ? (
        <section className="space-y-3">
          {!active ? (
            <EmptyState title="أضيفي خطة من الإعدادات لتظهر الحصص هنا" />
          ) : (
            strengthCards.map((card) => {
              const body = (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={card.image} alt={card.label} className="block h-auto w-full" />
                  {card.done ? (
                    <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 text-sm font-bold text-teal-deep">
                      <Check size={16} /> مكتملة
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-card">
                        <span className="block h-full w-full bg-lime" />
                      </span>
                    </div>
                  ) : null}
                </>
              );
              if (!card.day) {
                return <div key={card.label} className="relative overflow-hidden rounded-[28px] opacity-60">{body}</div>;
              }
              return (
                <Link key={card.label} href={`/workouts/day/${card.day.id}`} className="relative block overflow-hidden rounded-[28px]">
                  {body}
                </Link>
              );
            })
          )}
        </section>
      ) : null}

      {tab === "cardio" ? (
        <section className="space-y-3">
          {CARDIO_CARDS.map((card) => (
            <button
              key={card.kind}
              type="button"
              className="block w-full overflow-hidden rounded-[28px]"
              onClick={() => {
                setEditing(null);
                setMachine(card.kind);
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={card.image} alt={card.label} className="block h-auto w-full" />
            </button>
          ))}
        </section>
      ) : null}

      {tab === "log" ? (
        <section className="space-y-3">
          <DateStrip value={logDate} onChange={setLogDate} title="السجل" />
          {logItems.length === 0 ? <EmptyState title="لا يوجد تمرين في هذا اليوم" /> : (
            <ul className="space-y-2">
              {logItems.map((item) => (
                <li key={`${item.kind}-${item.id}`}>
                  <button
                    type="button"
                    className="card flex w-full items-center justify-between gap-3 p-4 text-right"
                    onClick={() => setDetail(item.kind === "session" ? { kind: "session", session: item.session } : { kind: "cardio", log: item.log })}
                  >
                    <div>
                      <div className="font-extrabold">{item.title}</div>
                      <div className="text-xs text-muted">{formatArabicDate(item.date)}</div>
                    </div>
                    <div className="text-sm font-bold">{item.calories == null ? "—" : `${formatNumber(item.calories, 1)} سعرة`}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <Modal open={Boolean(machine)} title="تسجيل كارديو" onClose={() => { setMachine(null); setEditing(null); }}>
        {machine ? (
          <MachineCardioForm
            key={`${machine}-${editing?.id ?? "new"}`}
            kind={machine}
            initial={editing}
            initialRounds={editing ? draftsFromRounds(rounds.filter((round) => round.cardio_log_id === editing.id)) : []}
            saving={saving}
            onSubmit={(payload) => void saveMachine(payload)}
          />
        ) : null}
      </Modal>

      <Modal open={Boolean(detail)} title="تفاصيل التمرين" onClose={() => setDetail(null)}>
        {detail?.kind === "session" ? (
          <div className="space-y-3">
            <div className="font-extrabold">{detail.session.day_name}</div>
            <div className="text-sm text-muted">{formatArabicDate(detail.session.session_date)}</div>
            <Link className="btn btn-ghost w-full" href={`/workouts/session/${detail.session.id}`}>تعديل</Link>
            <button type="button" className="btn btn-danger w-full" onClick={() => void removeSession(detail.session.id)}>حذف</button>
          </div>
        ) : null}
        {detail?.kind === "cardio" ? (
          <div className="space-y-3">
            <div className="font-extrabold">{displayCardioName(detail.log)}</div>
            <div className="text-sm text-muted">{formatArabicDate(detail.log.logged_on)}</div>
            <div className="text-sm">{formatNumber(n(detail.log.duration_minutes), 1)} دقيقة</div>
            {detail.log.distance_km != null ? <div className="text-sm">{formatNumber(n(detail.log.distance_km), 2)} كم</div> : null}
            {detail.log.calories_burned != null ? <div className="text-sm">{formatNumber(n(detail.log.calories_burned), 1)} سعرة</div> : null}
            {detail.log.floors_climbed != null ? <div className="text-sm">{detail.log.floors_climbed} درجة</div> : null}
            {detail.log.jump_count != null ? <div className="text-sm">{detail.log.jump_count} نطة</div> : null}
            {detail.log.cardio_type === "treadmill_intervals" ? (
              <div className="text-sm">{roundsSummary(rounds.filter((round) => round.cardio_log_id === detail.log.id))}</div>
            ) : null}
            <button
              type="button"
              className="btn btn-ghost w-full"
              onClick={() => {
                const kind = machineKindFromLog(detail.log);
                if (!kind) {
                  toast("هذا النوع يُعدّل من السجل القديم", "err");
                  return;
                }
                setEditing(detail.log);
                setMachine(kind);
                setDetail(null);
              }}
            >
              تعديل
            </button>
            <button type="button" className="btn btn-danger w-full" onClick={() => void removeCardio(detail.log.id)}>حذف</button>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function displayCardioName(log: CardioLog) {
  if (log.cardio_type === "treadmill" || log.cardio_type === "treadmill_intervals") return "جهاز السير";
  if (log.cardio_type === "elliptical") return "الأوبتكال";
  if (log.cardio_type === "jump_rope") return "نط حبل";
  if (log.cardio_type === "stairs") return "الدرج";
  return cardioTitle(log);
}

export default function WorkoutsPage() {
  return (
    <Suspense>
      <WorkoutsInner />
    </Suspense>
  );
}
