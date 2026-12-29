"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Check, Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { ExerciseThumb } from "@/components/workouts/ExerciseThumb";
import { DateStrip } from "@/components/ui/DateStrip";
import { n } from "@/lib/db";
import { formatArabicDate, formatNumber } from "@/lib/format";
import { formatLastTime, targetLabel } from "@/lib/exercise-media";
import { comparePerformance, suggestProgression } from "@/lib/calc/progression";
import { loadLastPerformance, type LastPerformance } from "@/lib/workout-session";
import type { WorkoutSession, WorkoutSessionExercise, WorkoutSet } from "@/lib/types";

export default function SessionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { profile, toast } = useApp();
  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [exercises, setExercises] = useState<WorkoutSessionExercise[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [previous, setPrevious] = useState<Record<string, LastPerformance>>({});
  const [timer, setTimer] = useState(0);
  const [timerOn, setTimerOn] = useState(false);
  const [replacing, setReplacing] = useState<WorkoutSessionExercise | null>(null);
  const [replaceUrl, setReplaceUrl] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const exerciseRefs = useRef<Record<string, HTMLElement | null>>({});

  async function load() {
    const supabase = createClient();
    const { data: sessionRow, error } = await supabase.from("workout_sessions").select("*").eq("id", params.id).maybeSingle();
    if (error || !sessionRow) {
      toast(error?.message || "الجلسة غير موجودة", "err");
      return;
    }
    setSession(sessionRow as WorkoutSession);
    const { data: exRows, error: exError } = await supabase.from("workout_session_exercises").select("*").eq("session_id", params.id).order("sort_order");
    if (exError) {
      toast(exError.message, "err");
      return;
    }
    const nextExercises = (exRows ?? []) as WorkoutSessionExercise[];
    setExercises(nextExercises);
    const ids = nextExercises.map((item) => item.id);
    if (ids.length) {
      const { data: setRows, error: setError } = await supabase.from("workout_sets").select("*").in("session_exercise_id", ids).order("set_number");
      if (setError) toast(setError.message, "err");
      else setSets((setRows ?? []) as WorkoutSet[]);
    }
    const exerciseIds = nextExercises.map((item) => item.exercise_id).filter((id): id is string => Boolean(id));
    const last = await loadLastPerformance(supabase, exerciseIds, params.id);
    const mapped: Record<string, LastPerformance> = {};
    for (const exercise of nextExercises) {
      if (exercise.exercise_id && last[exercise.exercise_id]) mapped[exercise.id] = last[exercise.exercise_id];
    }
    setPrevious(mapped);
  }

  useEffect(() => {
    if (!profile || !params.id) return;
    let active = true;
    async function loadSession() {
      await load();
      if (!active) return;
    }
    void loadSession();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, params.id]);

  useEffect(() => {
    if (!timerOn || timer <= 0) return;
    const id = window.setTimeout(() => setTimer((value) => value - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timer, timerOn]);

  async function updateSet(set: WorkoutSet, patch: Partial<WorkoutSet>) {
    const supabase = createClient();
    const payload = { ...patch };
    if (patch.is_done) payload.completed_at = new Date().toISOString();
    const { error } = await supabase.from("workout_sets").update(payload).eq("id", set.id);
    if (error) toast(error.message, "err");
    else {
      const nextSets = sets.map((item) => (item.id === set.id ? { ...item, ...payload } : item));
      setSets(nextSets);
      if (patch.is_done) {
        const exercise = exercises.find((item) => item.id === set.session_exercise_id);
        if (exercise) {
          setTimer(exercise.rest_seconds);
          setTimerOn(true);
        }
        if (exerciseFinished(set.session_exercise_id, nextSets)) {
          setEditingId((current) => (current === set.session_exercise_id ? null : current));
          scrollToNextOpen(set.session_exercise_id, nextSets);
        }
      } else if (patch.is_done === false) {
        setEditingId(set.session_exercise_id);
      }
    }
  }

  function exerciseFinished(exerciseId: string, rows: WorkoutSet[]) {
    const exerciseSets = rows.filter((item) => item.session_exercise_id === exerciseId);
    return exerciseSets.length > 0 && exerciseSets.every((item) => item.is_done);
  }

  function scrollToNextOpen(exerciseId: string, rows: WorkoutSet[]) {
    const index = exercises.findIndex((item) => item.id === exerciseId);
    const next = exercises.slice(index + 1).find((item) => !exerciseFinished(item.id, rows) || editingId === item.id);
    const target = next ?? exercises.find((item) => !exerciseFinished(item.id, rows));
    if (!target) return;
    window.setTimeout(() => {
      exerciseRefs.current[target.id]?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  async function finishExercise(exercise: WorkoutSessionExercise) {
    const exerciseSets = sets.filter((item) => item.session_exercise_id === exercise.id);
    const pending = exerciseSets.filter((item) => !item.is_done);
    const supabase = createClient();
    for (const set of pending) {
      const { error } = await supabase.from("workout_sets").update({
        is_done: true,
        completed_at: new Date().toISOString(),
      }).eq("id", set.id);
      if (error) {
        toast(error.message, "err");
        return;
      }
    }
    const nextSets = sets.map((item) => (
      item.session_exercise_id === exercise.id ? { ...item, is_done: true, completed_at: item.completed_at ?? new Date().toISOString() } : item
    ));
    setSets(nextSets);
    setEditingId((current) => (current === exercise.id ? null : current));
    scrollToNextOpen(exercise.id, nextSets);
  }

  async function addSet(exercise: WorkoutSessionExercise) {
    const supabase = createClient();
    const existing = sets.filter((item) => item.session_exercise_id === exercise.id);
    const last = existing.at(-1);
    const { error } = await supabase.from("workout_sets").insert({
      session_exercise_id: exercise.id,
      user_id: exercise.user_id,
      set_number: existing.length + 1,
      weight_kg: last?.weight_kg ?? null,
      reps: last?.reps ?? null,
      is_done: false,
    });
    if (error) toast(error.message, "err");
    else void load();
  }

  async function replaceImage(file: File | null) {
    if (!replacing?.exercise_id) return;
    try {
      const supabase = createClient();
      let mediaPath = replacing.media_path;
      let mediaUrl = replaceUrl.trim() || null;
      if (file) {
        const ext = file.name.split(".").pop() || "jpg";
        mediaPath = `${replacing.user_id}/${crypto.randomUUID()}.${ext}`;
        const upload = await supabase.storage.from("exercise-media").upload(mediaPath, file, { contentType: file.type });
        if (upload.error) throw upload.error;
        mediaUrl = null;
      }
      const credit = file || replaceUrl.trim() ? "صورة خاصة" : replacing.image_credit;
      const libraryUpdate = await supabase.from("exercises").update({
        media_url: mediaUrl,
        media_path: file ? mediaPath : replaceUrl.trim() ? null : mediaPath,
        image_credit: credit,
      }).eq("id", replacing.exercise_id);
      if (libraryUpdate.error) throw libraryUpdate.error;
      const sessionUpdate = await supabase.from("workout_session_exercises").update({
        media_url: mediaUrl,
        media_path: file ? mediaPath : replaceUrl.trim() ? null : mediaPath,
        image_credit: credit,
      }).eq("id", replacing.id);
      if (sessionUpdate.error) throw sessionUpdate.error;
      toast("تم تحديث صورة التمرين");
      setReplacing(null);
      setReplaceUrl("");
      void load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "تعذر تحديث الصورة", "err");
    }
  }

  async function complete() {
    const supabase = createClient();
    const { error } = await supabase.from("workout_sessions").update({
      status: "completed",
      completed_at: new Date().toISOString(),
    }).eq("id", params.id);
    if (error) toast(error.message, "err");
    else {
      toast("حُفظت الجلسة وستظهر في التقويم والسجل");
      router.push("/workouts?tab=log");
    }
  }

  async function cancel() {
    if (!confirm("إلغاء هذه الجلسة؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("workout_sessions").update({ status: "cancelled" }).eq("id", params.id);
    if (error) toast(error.message, "err");
    else router.push("/workouts");
  }

  const doneCount = useMemo(() => sets.filter((item) => item.is_done).length, [sets]);
  const readOnly = session?.status !== "in_progress";

  if (!session) return <p className="py-10 text-center text-muted">جارٍ تحميل الجلسة...</p>;

  return (
    <div className="space-y-4 pb-28">
      <Link href="/workouts" className="text-sm font-semibold text-teal">العودة</Link>
      <DateStrip value={session.session_date} onChange={() => undefined} title="جلسة التمرين" />
      <div className="sticky top-2 z-10 hero-teal">
        <div className="relative z-10 text-sm text-white/80">{formatArabicDate(session.session_date)}</div>
        <h2 className="relative z-10 text-2xl font-extrabold">{session.day_name}</h2>
        <p className="relative z-10 text-sm text-white/85">{session.plan_name} · {doneCount} مجموعة مكتملة</p>
        {timerOn ? <p className="relative z-10 mt-1 text-lg font-bold">الراحة: {timer} ث</p> : null}
      </div>

      {session.notes ? <p className="card p-4 text-sm leading-7">{session.notes}</p> : null}

      {exercises.map((exercise) => {
        const exerciseSets = sets.filter((item) => item.session_exercise_id === exercise.id);
        const suggestion = suggestProgression(
          exerciseSets.map((item) => ({
            reps: item.reps,
            weight_kg: item.weight_kg == null ? null : n(item.weight_kg),
            is_done: item.is_done,
            good_form: item.good_form,
            rpe: item.rpe == null ? null : n(item.rpe),
            rir: item.rir == null ? null : n(item.rir),
          })),
          {
            sets: exercise.target_sets,
            repsMin: exercise.target_reps_min,
            repsMax: exercise.target_reps_max,
            repMode: exercise.rep_mode ?? "reps",
            incrementMinKg: exercise.load_increment_min_kg == null ? null : n(exercise.load_increment_min_kg),
            incrementMaxKg: exercise.load_increment_max_kg == null ? null : n(exercise.load_increment_max_kg),
          },
        );
        const prev = previous[exercise.id];
        const top = [...exerciseSets].filter((item) => item.is_done).sort((a, b) => n(b.weight_kg) - n(a.weight_kg) || (b.reps ?? 0) - (a.reps ?? 0))[0];
        const repMode = exercise.rep_mode ?? "reps";
        const finished = exerciseFinished(exercise.id, sets);
        const collapsed = finished && editingId !== exercise.id;
        if (collapsed) {
          return (
            <section
              key={exercise.id}
              ref={(node) => { exerciseRefs.current[exercise.id] = node; }}
              className="card flex items-center gap-3 p-3"
            >
              <ExerciseThumb name={exercise.name} mediaUrl={exercise.media_url} mediaPath={exercise.media_path} size={48} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{exercise.name}</div>
                <div className="truncate text-sm text-muted">{setSummary(exerciseSets)}</div>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-lime text-[#1e2a32]" aria-label="مكتمل">
                <Check size={18} />
              </span>
              {!readOnly ? (
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-soft text-teal-deep"
                  aria-label={`تعديل ${exercise.name}`}
                  onClick={() => setEditingId(exercise.id)}
                >
                  <Pencil size={16} />
                </button>
              ) : null}
            </section>
          );
        }
        return (
          <section
            key={exercise.id}
            ref={(node) => { exerciseRefs.current[exercise.id] = node; }}
            className="card p-4"
          >
            <div className="flex items-start gap-3">
              <ExerciseThumb name={exercise.name} mediaUrl={exercise.media_url} mediaPath={exercise.media_path} size={68} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold">{exercise.name}</h2>
                <p className="text-sm text-muted">{targetLabel(exercise.target_reps_min, exercise.target_reps_max, repMode, exercise.per_side)}</p>
                {exercise.target_weight_kg != null ? <p className="text-sm">الوزن المستهدف: {exercise.target_weight_kg} كجم</p> : null}
                <p className="text-sm font-semibold">{formatLastTime(prev?.weight ?? null, prev?.reps ?? null, repMode)}</p>
                {exercise.alternative ? <p className="text-xs text-muted">بديل: {exercise.alternative}</p> : null}
              </div>
            </div>
            {exercise.notes ? <p className="mt-2 text-sm">{exercise.notes}</p> : null}
            {exercise.image_credit ? <p className="mt-1 text-xs text-muted">{exercise.image_credit}</p> : null}
            {!readOnly ? (
              <button className="mt-2 text-sm font-semibold text-teal" type="button" onClick={() => { setReplacing(exercise); setReplaceUrl(exercise.media_url ?? ""); }}>
                تغيير الصورة
              </button>
            ) : null}
            {prev && top ? <p className="mt-2 text-sm">{comparePerformance({ weight: prev.weight, reps: prev.reps }, { weight: top.weight_kg == null ? null : n(top.weight_kg), reps: top.reps })}</p> : null}
            <p className="mt-1 text-sm text-teal-deep">{suggestion.message}</p>
            <div className="mt-3 space-y-3">
              {exerciseSets.map((set) => (
                <SetEditor
                  key={`${set.id}-${set.weight_kg ?? ""}-${set.reps ?? ""}-${set.is_done}`}
                  set={set}
                  repMode={repMode}
                  targetMin={exercise.target_reps_min}
                  targetMax={exercise.target_reps_max}
                  targetWeight={exercise.target_weight_kg}
                  disabled={readOnly}
                  onSave={(patch) => void updateSet(set, patch)}
                />
              ))}
            </div>
            {!readOnly ? <button className="btn btn-ghost mt-3 w-full" onClick={() => void addSet(exercise)}>مجموعة إضافية</button> : null}
            {!readOnly ? (
              <button className="btn btn-lime mt-2 w-full" type="button" onClick={() => void finishExercise(exercise)}>
                إنهاء التمرين
              </button>
            ) : null}
          </section>
        );
      })}

      {!readOnly ? (
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary flex-1 py-3" onClick={() => void complete()}>حفظ الجلسة</button>
          <button className="btn btn-danger" onClick={() => void cancel()}>إلغاء</button>
        </div>
      ) : null}

      {replacing ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center">
          <button className="absolute inset-0" aria-label="إغلاق" onClick={() => setReplacing(null)} />
          <div className="card relative z-10 w-full max-w-md space-y-3 p-4">
            <h2 className="font-bold">تغيير صورة {replacing.name}</h2>
            <input className="field" placeholder="رابط صورة" value={replaceUrl} onChange={(e) => setReplaceUrl(e.target.value)} />
            <button className="btn btn-primary w-full" type="button" onClick={() => void replaceImage(null)}>حفظ الرابط</button>
            <input className="field" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void replaceImage(e.target.files?.[0] ?? null)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function setSummary(sets: WorkoutSet[]) {
  const parts = sets.map((set) => {
    const weightValue = set.weight_kg == null ? null : n(set.weight_kg);
    const weight = weightValue == null ? "—" : `${formatNumber(weightValue, Number.isInteger(weightValue) ? 0 : 1)}كجم`;
    const reps = set.reps == null ? "—" : String(set.reps);
    return `${weight} × ${reps}`;
  });
  const shown = parts.slice(0, 3).join("، ");
  return `${sets.length} × ${shown}${parts.length > 3 ? "…" : ""}`;
}

function SetEditor({
  set,
  repMode,
  targetMin,
  targetMax,
  targetWeight,
  disabled,
  onSave,
}: {
  set: WorkoutSet;
  repMode: "reps" | "seconds";
  targetMin: number;
  targetMax: number;
  targetWeight: number | null;
  disabled: boolean;
  onSave: (patch: Partial<WorkoutSet>) => void;
}) {
  const [weight, setWeight] = useState(set.weight_kg == null ? "" : String(set.weight_kg));
  const [reps, setReps] = useState(set.reps == null ? "" : String(set.reps));
  const [rir, setRir] = useState(set.rir == null ? "" : String(set.rir));

  function saveNumbers() {
    onSave({
      weight_kg: weight ? Number(weight) : null,
      reps: reps ? Number(reps) : null,
      rir: rir ? Number(rir) : null,
    });
  }

  return (
    <div className="rounded-2xl bg-bg p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-semibold">مجموعة {set.set_number}</div>
        <div className="text-xs text-muted">
          الهدف {targetMin}–{targetMax} {repMode === "seconds" ? "ثانية" : "تكرار"}
          {targetWeight != null ? ` · ${targetWeight} كجم` : ""}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">
          الوزن كجم
          <input
            className="field mt-1 text-lg"
            type="number"
            inputMode="decimal"
            step="0.5"
            placeholder="كجم"
            disabled={disabled}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            onBlur={saveNumbers}
          />
        </label>
        <label className="text-sm">
          {repMode === "seconds" ? "الثواني" : "التكرار"}
          <input
            className="field mt-1 text-lg"
            type="number"
            inputMode="numeric"
            placeholder={repMode === "seconds" ? "ثانية" : "تكرار"}
            disabled={disabled}
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            onBlur={saveNumbers}
          />
        </label>
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
        <label className="text-sm">
          المتبقي قبل الفشل
          <input
            className="field mt-1"
            type="number"
            min="0"
            max="10"
            step="0.5"
            placeholder="1–2"
            disabled={disabled}
            value={rir}
            onChange={(e) => setRir(e.target.value)}
            onBlur={saveNumbers}
          />
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            disabled={disabled}
            checked={set.good_form === true}
            onChange={(e) => onSave({ good_form: e.target.checked })}
          />
          أداء جيد
        </label>
      </div>
      <button
        className={`btn mt-3 w-full py-3 ${set.is_done ? "btn-lime" : "btn-primary"}`}
        disabled={disabled}
        onClick={() => {
          saveNumbers();
          onSave({
            weight_kg: weight ? Number(weight) : null,
            reps: reps ? Number(reps) : null,
            rir: rir ? Number(rir) : null,
            is_done: !set.is_done,
          });
        }}
      >
        {set.is_done ? "تمت" : "تعليم كمكتملة"}
      </button>
    </div>
  );
}
