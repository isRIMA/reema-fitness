"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  emptyRound,
  generateIntervalRounds,
  parseDurationMinutes,
  parseLevel,
  roundsDuration,
  type RoundDraft,
} from "@/lib/cardio-rounds";
import type { CardioLog, CardioType } from "@/lib/types";

export type MachineKind = "treadmill" | "elliptical" | "jump_rope" | "stairs";

export type MachineSavePayload = {
  cardio_type: CardioType;
  duration_minutes: number;
  distance_km: number | null;
  calories_burned: number | null;
  floors_climbed: number | null;
  jump_count: number | null;
  rounds: { difficulty_level: number; duration_minutes: number }[];
};

const TITLES: Record<MachineKind, string> = {
  treadmill: "جهاز السير",
  elliptical: "الأوبتكال",
  jump_rope: "نط حبل",
  stairs: "الدرج",
};

export function machineKindFromLog(log: CardioLog): MachineKind | null {
  if (log.cardio_type === "treadmill" || log.cardio_type === "treadmill_intervals") return "treadmill";
  if (log.cardio_type === "elliptical") return "elliptical";
  if (log.cardio_type === "jump_rope") return "jump_rope";
  if (log.cardio_type === "stairs") return "stairs";
  return null;
}

export function MachineCardioForm({
  kind,
  initial,
  initialRounds,
  saving,
  onSubmit,
}: {
  kind: MachineKind;
  initial?: CardioLog | null;
  initialRounds?: RoundDraft[];
  saving: boolean;
  onSubmit: (payload: MachineSavePayload) => Promise<void> | void;
}) {
  const [duration, setDuration] = useState(initial ? String(initial.duration_minutes) : "20");
  const [calories, setCalories] = useState(initial?.calories_burned == null ? "" : String(initial.calories_burned));
  const [distance, setDistance] = useState(initial?.distance_km == null ? "" : String(initial.distance_km));
  const [floors, setFloors] = useState(initial?.floors_climbed == null ? "" : String(initial.floors_climbed));
  const [jumps, setJumps] = useState(initial?.jump_count == null ? "" : String(initial.jump_count));
  const [intervals, setIntervals] = useState(initial?.cardio_type === "treadmill_intervals" || Boolean(initialRounds?.length));
  const [rounds, setRounds] = useState<RoundDraft[]>(initialRounds ?? []);
  const [levelA, setLevelA] = useState("8");
  const [minutesA, setMinutesA] = useState("1");
  const [levelB, setLevelB] = useState("3");
  const [minutesB, setMinutesB] = useState("2");
  const [repeatCount, setRepeatCount] = useState("3");
  const [error, setError] = useState("");

  const parsedRounds = useMemo(() => rounds.map((round) => ({
    difficulty_level: parseLevel(round.difficulty_level),
    duration_minutes: parseDurationMinutes(round.duration_minutes),
  })), [rounds]);

  const totalMinutes = useMemo(() => {
    if (!parsedRounds.length || parsedRounds.some((round) => round.duration_minutes == null)) return null;
    return roundsDuration(parsedRounds.map((round) => ({ duration_minutes: round.duration_minutes ?? 0 })));
  }, [parsedRounds]);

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
    setRounds(generateIntervalRounds({
      levelA: firstLevel,
      minutesA: firstMinutes,
      levelB: secondLevel,
      minutesB: secondMinutes,
      count,
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const useIntervals = kind === "treadmill" && intervals;
    if (useIntervals) {
      if (!rounds.length || totalMinutes == null || parsedRounds.some((round) => round.difficulty_level == null)) {
        setError("أضيفي جولة واحدة على الأقل وتحققي من اللفل والمدة");
        return;
      }
    } else if (!(Number(duration) > 0)) {
      setError("المدة يجب أن تكون أكبر من صفر");
      return;
    }
    setError("");
    await onSubmit({
      cardio_type: useIntervals ? "treadmill_intervals" : kind,
      duration_minutes: useIntervals ? (totalMinutes ?? 0) : Number(duration),
      distance_km: distance === "" ? null : Number(distance),
      calories_burned: calories === "" ? null : Number(calories),
      floors_climbed: kind === "stairs" && floors !== "" ? Number(floors) : null,
      jump_count: kind === "jump_rope" && jumps !== "" ? Number(jumps) : null,
      rounds: useIntervals
        ? parsedRounds.map((round) => ({
            difficulty_level: round.difficulty_level ?? 0,
            duration_minutes: round.duration_minutes ?? 0,
          }))
        : [],
    });
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <h2 className="text-lg font-extrabold">{TITLES[kind]}</h2>
      {!(kind === "treadmill" && intervals) ? (
        <label className="block text-sm">المدة بالدقائق
          <input className="field mt-1" type="number" min="0.5" step="0.5" value={duration} onChange={(e) => setDuration(e.target.value)} />
        </label>
      ) : null}
      <label className="block text-sm">السعرات المحروقة
        <input className="field mt-1" type="number" min="0" step="0.1" value={calories} onChange={(e) => setCalories(e.target.value)} />
      </label>
      <label className="block text-sm">المسافة كم
        <input className="field mt-1" type="number" min="0" step="0.01" value={distance} onChange={(e) => setDistance(e.target.value)} />
      </label>
      {kind === "stairs" ? (
        <label className="block text-sm">كم درجة
          <input className="field mt-1" type="number" min="0" step="1" value={floors} onChange={(e) => setFloors(e.target.value)} />
        </label>
      ) : null}
      {kind === "jump_rope" ? (
        <label className="block text-sm">كم نطة
          <input className="field mt-1" type="number" min="0" step="1" value={jumps} onChange={(e) => setJumps(e.target.value)} />
        </label>
      ) : null}
      {kind === "treadmill" ? (
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={intervals} onChange={(e) => setIntervals(e.target.checked)} />
          جولات السير
        </label>
      ) : null}
      {kind === "treadmill" && intervals ? (
        <div className="space-y-3">
          <div className="rounded-[24px] bg-card p-3">
            <div className="text-sm font-bold">بناء سريع للجولات</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-xs">لفل أ
                <input className="field mt-1" type="number" min="0.5" step="0.5" value={levelA} onChange={(e) => setLevelA(e.target.value)} />
              </label>
              <label className="text-xs">كم دقيقة
                <input className="field mt-1" value={minutesA} onChange={(e) => setMinutesA(e.target.value)} />
              </label>
              <label className="text-xs">لفل ب
                <input className="field mt-1" type="number" min="0.5" step="0.5" value={levelB} onChange={(e) => setLevelB(e.target.value)} />
              </label>
              <label className="text-xs">كم دقيقة
                <input className="field mt-1" value={minutesB} onChange={(e) => setMinutesB(e.target.value)} />
              </label>
            </div>
            <label className="mt-2 block text-xs">عدد التكرارات
              <input className="field mt-1" type="number" min="1" step="1" value={repeatCount} onChange={(e) => setRepeatCount(e.target.value)} />
            </label>
            <button type="button" className="btn btn-lime mt-3 w-full" onClick={buildRounds}>إنشاء الجولات</button>
          </div>
          {rounds.map((round, index) => (
            <div key={index} className="grid grid-cols-2 gap-2 rounded-[22px] bg-bg p-3">
              <label className="text-xs">لفل الصعوبة
                <input
                  className="field mt-1"
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={round.difficulty_level}
                  onChange={(e) => setRounds((prev) => prev.map((item, itemIndex) => itemIndex === index ? { ...item, difficulty_level: e.target.value } : item))}
                />
              </label>
              <label className="text-xs">كم دقيقة
                <input
                  className="field mt-1"
                  value={round.duration_minutes}
                  onChange={(e) => setRounds((prev) => prev.map((item, itemIndex) => itemIndex === index ? { ...item, duration_minutes: e.target.value } : item))}
                />
              </label>
            </div>
          ))}
          <button type="button" className="btn btn-ghost w-full" onClick={() => setRounds((prev) => [...prev, emptyRound()])}>إضافة جولة</button>
          <div className="rounded-[22px] bg-teal-soft px-3 py-3 text-sm">مجموع الدقائق: {totalMinutes == null ? "—" : totalMinutes}</div>
        </div>
      ) : null}
      {error ? <p className="text-sm text-coral">{error}</p> : null}
      <button className="btn btn-primary w-full" disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ الكارديو"}</button>
    </form>
  );
}
