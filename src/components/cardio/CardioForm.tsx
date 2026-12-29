"use client";

import { FormEvent, useMemo, useState } from "react";
import { CARDIO_TYPES } from "@/lib/cardio";
import {
  emptyRound,
  generateIntervalRounds,
  parseDurationMinutes,
  parseLevel,
  roundsDuration,
  type RoundDraft,
} from "@/lib/cardio-rounds";
import { nOrNull } from "@/lib/db";
import { cardioLogSchema } from "@/lib/validations";
import type { CardioLog, CardioType } from "@/lib/types";

export type CardioDraft = {
  cardio_type: CardioType;
  custom_name: string;
  duration_minutes: string;
  distance_km: string;
  calories_burned: string;
  incline_or_speed: string;
  notes: string;
  rounds: RoundDraft[];
};

export type CardioSavePayload = {
  cardio_type: CardioType;
  custom_name: string | null;
  duration_minutes: number;
  distance_km: number | null;
  calories_burned: number | null;
  incline_or_speed: string | null;
  notes: string | null;
  rounds: { difficulty_level: number; duration_minutes: number }[];
};

export function emptyCardioDraft(): CardioDraft {
  return {
    cardio_type: "treadmill_intervals",
    custom_name: "",
    duration_minutes: "20",
    distance_km: "",
    calories_burned: "",
    incline_or_speed: "",
    notes: "",
    rounds: [],
  };
}

export function draftFromLog(log: CardioLog, rounds: RoundDraft[] = []): CardioDraft {
  return {
    cardio_type: log.cardio_type,
    custom_name: log.custom_name ?? "",
    duration_minutes: String(log.duration_minutes ?? ""),
    distance_km: log.distance_km == null ? "" : String(log.distance_km),
    calories_burned: log.calories_burned == null ? "" : String(log.calories_burned),
    incline_or_speed: log.incline_or_speed ?? "",
    notes: log.notes ?? "",
    rounds,
  };
}

export function CardioForm({
  initial,
  saving,
  submitLabel,
  onSubmit,
}: {
  initial?: CardioDraft;
  saving: boolean;
  submitLabel: string;
  onSubmit: (payload: CardioSavePayload) => Promise<void> | void;
}) {
  const [draft, setDraft] = useState<CardioDraft>(initial ?? emptyCardioDraft());
  const [error, setError] = useState("");
  const [levelA, setLevelA] = useState("8");
  const [minutesA, setMinutesA] = useState("1");
  const [levelB, setLevelB] = useState("3");
  const [minutesB, setMinutesB] = useState("2");
  const [repeatCount, setRepeatCount] = useState("3");

  function set<K extends keyof CardioDraft>(key: K, value: CardioDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  const parsedRounds = useMemo(() => {
    return draft.rounds.map((round) => ({
      difficulty_level: parseLevel(round.difficulty_level),
      duration_minutes: parseDurationMinutes(round.duration_minutes),
    }));
  }, [draft.rounds]);

  const totalMinutes = useMemo(() => {
    if (!parsedRounds.length || parsedRounds.some((round) => round.duration_minutes == null)) return null;
    return roundsDuration(parsedRounds.map((round) => ({ duration_minutes: round.duration_minutes ?? 0 })));
  }, [parsedRounds]);

  function updateRound(index: number, patch: Partial<RoundDraft>) {
    setDraft((prev) => ({
      ...prev,
      rounds: prev.rounds.map((round, roundIndex) => (roundIndex === index ? { ...round, ...patch } : round)),
    }));
  }

  function buildRounds() {
    const firstLevel = parseLevel(levelA);
    const secondLevel = parseLevel(levelB);
    const firstMinutes = parseDurationMinutes(minutesA);
    const secondMinutes = parseDurationMinutes(minutesB);
    const count = Number(repeatCount);
    if (!firstLevel || !secondLevel || !firstMinutes || !secondMinutes || !Number.isInteger(count) || count < 1) {
      setError("أدخلي لفل ومدة صحيحين وعدد تكرارات لا يقل عن 1");
      return;
    }
    setError("");
    set("rounds", generateIntervalRounds({
      levelA: firstLevel,
      minutesA: firstMinutes,
      levelB: secondLevel,
      minutesB: secondMinutes,
      count,
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const intervals = draft.cardio_type === "treadmill_intervals";
    if (intervals) {
      if (!draft.rounds.length) {
        setError("أضيفي جولة واحدة على الأقل");
        return;
      }
      if (totalMinutes == null || parsedRounds.some((round) => round.difficulty_level == null)) {
        setError("تحققي من لفل الصعوبة ومدة كل جولة");
        return;
      }
    }
    const parsed = cardioLogSchema.safeParse({
      cardio_type: draft.cardio_type,
      custom_name: draft.custom_name,
      duration_minutes: intervals ? totalMinutes : draft.duration_minutes,
      distance_km: draft.distance_km === "" ? null : draft.distance_km,
      calories_burned: draft.calories_burned === "" ? null : draft.calories_burned,
      incline_or_speed: intervals ? "" : draft.incline_or_speed,
      notes: draft.notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "تحقق من بيانات الكارديو");
      return;
    }
    setError("");
    await onSubmit({
      cardio_type: parsed.data.cardio_type,
      custom_name: parsed.data.cardio_type === "other" ? parsed.data.custom_name?.trim() || null : null,
      duration_minutes: parsed.data.duration_minutes,
      distance_km: nOrNull(parsed.data.distance_km),
      calories_burned: nOrNull(parsed.data.calories_burned),
      incline_or_speed: parsed.data.incline_or_speed?.trim() || null,
      notes: parsed.data.notes?.trim() || null,
      rounds: intervals
        ? parsedRounds.map((round) => ({
            difficulty_level: round.difficulty_level ?? 0,
            duration_minutes: round.duration_minutes ?? 0,
          }))
        : [],
    });
  }

  const intervals = draft.cardio_type === "treadmill_intervals";

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <label className="block text-sm">نوع الكارديو
        <select
          className="field mt-1"
          value={draft.cardio_type}
          onChange={(e) => set("cardio_type", e.target.value as CardioType)}
        >
          {CARDIO_TYPES.map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </select>
      </label>
      {draft.cardio_type === "other" ? (
        <label className="block text-sm">اسم مخصص
          <input className="field mt-1" value={draft.custom_name} onChange={(e) => set("custom_name", e.target.value)} />
        </label>
      ) : null}

      {intervals ? (
        <div className="space-y-3">
          <div className="rounded-[24px] bg-card p-3">
            <div className="text-sm font-bold">بناء سريع للجولات</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-xs">لفل أ
                <input className="field mt-1" type="number" min="0.5" step="0.5" value={levelA} onChange={(e) => setLevelA(e.target.value)} />
              </label>
              <label className="text-xs">كم دقيقة
                <input className="field mt-1" value={minutesA} onChange={(e) => setMinutesA(e.target.value)} placeholder="1 أو 1.5" />
              </label>
              <label className="text-xs">لفل ب
                <input className="field mt-1" type="number" min="0.5" step="0.5" value={levelB} onChange={(e) => setLevelB(e.target.value)} />
              </label>
              <label className="text-xs">كم دقيقة
                <input className="field mt-1" value={minutesB} onChange={(e) => setMinutesB(e.target.value)} placeholder="2 أو 1:30" />
              </label>
            </div>
            <label className="mt-2 block text-xs">عدد التكرارات
              <input className="field mt-1" type="number" min="1" step="1" value={repeatCount} onChange={(e) => setRepeatCount(e.target.value)} />
            </label>
            <button type="button" className="btn btn-lime mt-3 w-full" onClick={buildRounds}>إنشاء الجولات</button>
          </div>

          {draft.rounds.map((round, index) => (
            <div key={index} className="rounded-[22px] bg-bg p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="text-sm font-bold">جولة {index + 1}</div>
                <button
                  type="button"
                  className="text-xs font-bold text-coral"
                  onClick={() => set("rounds", draft.rounds.filter((_, roundIndex) => roundIndex !== index))}
                >
                  حذف
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs">لفل الصعوبة
                  <input className="field mt-1" type="number" min="0.5" step="0.5" value={round.difficulty_level} onChange={(e) => updateRound(index, { difficulty_level: e.target.value })} />
                </label>
                <label className="text-xs">كم دقيقة
                  <input className="field mt-1" value={round.duration_minutes} onChange={(e) => updateRound(index, { duration_minutes: e.target.value })} />
                </label>
              </div>
            </div>
          ))}

          <button
            type="button"
            className="btn btn-ghost w-full"
            onClick={() => set("rounds", [...draft.rounds, emptyRound()])}
          >
            إضافة جولة
          </button>

          <div className="rounded-[22px] bg-teal-soft px-3 py-3 text-sm">
            مجموع الدقائق: {totalMinutes == null ? "—" : totalMinutes}
          </div>

          <label className="block text-sm">المسافة كم
            <input className="field mt-1" type="number" min="0" step="0.01" value={draft.distance_km} onChange={(e) => set("distance_km", e.target.value)} />
          </label>
        </div>
      ) : (
        <>
          <label className="block text-sm">المدة بالدقائق
            <input className="field mt-1" type="number" min="0.5" step="0.5" value={draft.duration_minutes} onChange={(e) => set("duration_minutes", e.target.value)} />
          </label>
          <label className="block text-sm">المسافة كم (اختياري)
            <input className="field mt-1" type="number" min="0" step="0.01" value={draft.distance_km} onChange={(e) => set("distance_km", e.target.value)} />
          </label>
          <label className="block text-sm">الميل أو السرعة (اختياري)
            <input className="field mt-1" value={draft.incline_or_speed} onChange={(e) => set("incline_or_speed", e.target.value)} placeholder="مثال: ميل 5 أو 6 كم/س" />
          </label>
        </>
      )}

      <label className="block text-sm">السعرات المحروقة (اختياري)
        <input className="field mt-1" type="number" min="0" step="0.1" value={draft.calories_burned} onChange={(e) => set("calories_burned", e.target.value)} />
      </label>
      <label className="block text-sm">ملاحظة (اختياري)
        <textarea className="field mt-1 min-h-16" value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
      </label>
      {error ? <p className="text-sm text-coral">{error}</p> : null}
      <button className="btn btn-primary w-full" disabled={saving}>{saving ? "جارٍ الحفظ..." : submitLabel}</button>
    </form>
  );
}
