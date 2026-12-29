"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { EmptyState } from "@/components/ui/EmptyState";
import { currentUserId } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { applyReemaPlan, REEMA_PLAN_NAME } from "@/lib/reema-plan";
import type { Exercise, WorkoutPlan, WorkoutPlanDay, WorkoutPlanExercise } from "@/lib/types";

export default function PlansPage() {
  const { profile, toast } = useApp();
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [days, setDays] = useState<WorkoutPlanDay[]>([]);
  const [items, setItems] = useState<WorkoutPlanExercise[]>([]);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [applying, setApplying] = useState(false);

  async function load() {
    const supabase = createClient();
    const [planRes, dayRes, itemRes, libRes] = await Promise.all([
      supabase.from("workout_plans").select("*").order("created_at", { ascending: false }),
      supabase.from("workout_plan_days").select("*").order("sort_order"),
      supabase.from("workout_plan_exercises").select("*").order("sort_order"),
      supabase.from("exercises").select("*").order("name"),
    ]);
    if (planRes.error || dayRes.error || itemRes.error || libRes.error) {
      toast("تعذر تحميل الخطط", "err");
      return;
    }
    setPlans((planRes.data ?? []) as WorkoutPlan[]);
    setDays((dayRes.data ?? []) as WorkoutPlanDay[]);
    setItems((itemRes.data ?? []) as WorkoutPlanExercise[]);
    setLibrary((libRes.data ?? []) as Exercise[]);
  }

  useEffect(() => {
    if (!profile) return;
    let active = true;
    async function loadPlans() {
      await load();
      if (!active) return;
    }
    void loadPlans();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  async function createPlan(event: FormEvent) {
    event.preventDefault();
    const supabase = createClient();
    const userId = await currentUserId();
    const { data, error } = await supabase.from("workout_plans").insert({
      user_id: userId,
      name,
      is_active: plans.every((plan) => !plan.is_active),
    }).select("*").single();
    if (error || !data) {
      toast(error?.message || "تعذر الإنشاء", "err");
      return;
    }
    const { error: dayError } = await supabase.from("workout_plan_days").insert({
      plan_id: data.id,
      user_id: userId,
      weekday: null,
      name: "حصة 1",
      short_label: "حصة 1",
      is_rest: false,
      sort_order: 0,
    });
    if (dayError) toast(dayError.message, "err");
    else {
      setName("");
      setSelected(data.id);
      toast("أُنشئت الخطة. أضيفي الحصص والتمارين، واختاري الحصة يوم التمرين.");
      void load();
    }
  }

  async function addTemplate() {
    setApplying(true);
    try {
      const supabase = createClient();
      const userId = await currentUserId();
      const planId = await applyReemaPlan(supabase, userId);
      setSelected(planId);
      toast("أُضيفت خطة ريما دون تسجيل أي جلسة.");
      await load();
    } catch (err) {
      toast(errorMessage(err, "تعذر إضافة الخطة"), "err");
    } finally {
      setApplying(false);
    }
  }

  async function activate(plan: WorkoutPlan) {
    const supabase = createClient();
    const userId = await currentUserId();
    const { error: clearError } = await supabase.from("workout_plans").update({ is_active: false }).eq("user_id", userId).eq("is_active", true);
    if (clearError) {
      toast(clearError.message, "err");
      return;
    }
    const { error } = await supabase.from("workout_plans").update({ is_active: true, archived_at: null }).eq("id", plan.id);
    if (error) toast(error.message, "err");
    else {
      toast("أصبحت الخطة النشطة");
      void load();
    }
  }

  async function archive(plan: WorkoutPlan) {
    const supabase = createClient();
    const { error } = await supabase.from("workout_plans").update({ archived_at: new Date().toISOString(), is_active: false }).eq("id", plan.id);
    if (error) toast(error.message, "err");
    else {
      toast("أُرشفت الخطة وبقيت جلساتها");
      void load();
    }
  }

  async function duplicate(plan: WorkoutPlan) {
    try {
      const supabase = createClient();
      const userId = await currentUserId();
      const { data, error } = await supabase.from("workout_plans").insert({
        user_id: userId,
        name: `${plan.name} (نسخة)`,
        is_active: false,
        notes: plan.notes,
      }).select("*").single();
      if (error || !data) throw error;
      const planDays = days.filter((day) => day.plan_id === plan.id).sort((a, b) => a.sort_order - b.sort_order);
      for (const day of planDays) {
        const created = await supabase.from("workout_plan_days").insert({
          plan_id: data.id,
          user_id: userId,
          weekday: day.weekday,
          name: day.name,
          short_label: day.short_label,
          is_rest: day.is_rest,
          sort_order: day.sort_order,
          notes: day.notes,
          cardio_note: day.cardio_note,
        }).select("*").single();
        if (created.error || !created.data) throw created.error;
        const copies = items.filter((item) => item.plan_day_id === day.id).map((item) => ({
          plan_day_id: created.data.id,
          user_id: userId,
          exercise_id: item.exercise_id,
          sort_order: item.sort_order,
          target_sets: item.target_sets,
          target_reps_min: item.target_reps_min,
          target_reps_max: item.target_reps_max,
          target_weight_kg: item.target_weight_kg,
          rest_seconds: item.rest_seconds,
          notes: item.notes,
          rep_mode: item.rep_mode ?? "reps",
          per_side: item.per_side ?? false,
          alternative: item.alternative,
          load_increment_min_kg: item.load_increment_min_kg,
          load_increment_max_kg: item.load_increment_max_kg,
          target_rir_min: item.target_rir_min,
          target_rir_max: item.target_rir_max,
        }));
        if (copies.length) {
          const copyError = await supabase.from("workout_plan_exercises").insert(copies);
          if (copyError.error) throw copyError.error;
        }
      }
      toast("نُسخت الخطة. الخطة الأصلية وجلساتها بقيت كما هي.");
      void load();
    } catch (err) {
      toast(errorMessage(err, "تعذر النسخ"), "err");
    }
  }

  async function addDay(planId: string) {
    const supabase = createClient();
    const userId = await currentUserId();
    const count = days.filter((day) => day.plan_id === planId).length;
    const label = `حصة ${count + 1}`;
    const { error } = await supabase.from("workout_plan_days").insert({
      plan_id: planId,
      user_id: userId,
      weekday: null,
      name: label,
      short_label: label,
      is_rest: false,
      sort_order: count,
    });
    if (error) toast(error.message, "err");
    else void load();
  }

  const current = plans.find((plan) => plan.id === selected) ?? plans.find((plan) => plan.is_active) ?? plans[0];

  return (
    <div className="space-y-4">
      <Link href="/workouts" className="text-sm font-semibold text-teal">العودة للتمارين</Link>
      <h1 className="text-2xl font-bold">خطط التدريب</h1>
      <form onSubmit={createPlan} className="card flex flex-wrap gap-2 p-4">
        <input className="field flex-1" placeholder="اسم الخطة" required value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-primary">خطة جديدة</button>
      </form>
      <button className="btn btn-lime w-full" disabled={applying} onClick={() => void addTemplate()}>
        {applying ? "جارٍ الإضافة..." : `إضافة ${REEMA_PLAN_NAME}`}
      </button>
      <div className="flex flex-wrap gap-2">
        {plans.map((plan) => (
          <button key={plan.id} className={`btn ${current?.id === plan.id ? "btn-lime" : "btn-ghost"}`} onClick={() => setSelected(plan.id)}>
            {plan.name}{plan.is_active ? " · نشطة" : ""}{plan.archived_at ? " · أرشيف" : ""}
          </button>
        ))}
      </div>
      {!current ? <EmptyState title="لا توجد خطط بعد" /> : (
        <section className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost" onClick={() => void activate(current)}>جعلها النشطة</button>
            <button className="btn btn-ghost" onClick={() => void duplicate(current)}>نسخ كإصدار جديد</button>
            <button className="btn btn-ghost" onClick={() => void addDay(current.id)}>إضافة حصة</button>
            <button className="btn btn-danger" onClick={() => void archive(current)}>أرشفة</button>
          </div>
          {current.notes ? <p className="card whitespace-pre-line p-4 text-sm leading-7">{current.notes}</p> : null}
          {days.filter((day) => day.plan_id === current.id).sort((a, b) => a.sort_order - b.sort_order).map((day) => (
            <DayEditor key={day.id} day={day} items={items.filter((item) => item.plan_day_id === day.id)} library={library} onChanged={load} />
          ))}
        </section>
      )}
    </div>
  );
}

function DayEditor({
  day,
  items,
  library,
  onChanged,
}: {
  day: WorkoutPlanDay;
  items: WorkoutPlanExercise[];
  library: Exercise[];
  onChanged: () => Promise<void>;
}) {
  const { toast } = useApp();
  const [name, setName] = useState(day.short_label || day.name);
  const [rest, setRest] = useState(day.is_rest);
  const [exerciseId, setExerciseId] = useState("");
  const selectedExerciseId = exerciseId || library[0]?.id || "";
  const [sets, setSets] = useState("3");
  const [min, setMin] = useState("8");
  const [max, setMax] = useState("12");
  const [weight, setWeight] = useState("");
  const [restSec, setRestSec] = useState("90");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  async function saveDay() {
    const supabase = createClient();
    const { error } = await supabase.from("workout_plan_days").update({
      name,
      short_label: name,
      is_rest: rest,
    }).eq("id", day.id);
    if (error) toast(error.message, "err");
    else {
      toast("حُفظت الحصة");
      void onChanged();
    }
  }

  function startEdit(item: WorkoutPlanExercise) {
    setEditingId(item.id);
    setExerciseId(item.exercise_id);
    setSets(String(item.target_sets));
    setMin(String(item.target_reps_min));
    setMax(String(item.target_reps_max));
    setWeight(item.target_weight_kg == null ? "" : String(item.target_weight_kg));
    setRestSec(String(item.rest_seconds));
    setNotes(item.notes ?? "");
  }

  async function addExercise(event: FormEvent) {
    event.preventDefault();
    if (!selectedExerciseId) {
      toast("أضف تمريناً في المكتبة أولاً", "err");
      return;
    }
    const supabase = createClient();
    const userId = await currentUserId();
    const payload = {
      exercise_id: selectedExerciseId,
      target_sets: Number(sets),
      target_reps_min: Number(min),
      target_reps_max: Number(max),
      target_weight_kg: weight ? Number(weight) : null,
      rest_seconds: Number(restSec),
      notes: notes || null,
    };
    const { error } = editingId
      ? await supabase.from("workout_plan_exercises").update(payload).eq("id", editingId)
      : await supabase.from("workout_plan_exercises").insert({
          ...payload,
          plan_day_id: day.id,
          user_id: userId,
          sort_order: items.length,
        });
    if (error) toast(error.message, "err");
    else {
      toast(editingId ? "عُدّل التمرين" : "أُضيف التمرين");
      setEditingId(null);
      void onChanged();
    }
  }

  async function removeItem(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("workout_plan_exercises").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else void onChanged();
  }

  async function move(id: string, direction: -1 | 1) {
    const index = items.findIndex((item) => item.id === id);
    const swap = items[index + direction];
    if (!swap) return;
    const supabase = createClient();
    await supabase.from("workout_plan_exercises").update({ sort_order: swap.sort_order }).eq("id", id);
    await supabase.from("workout_plan_exercises").update({ sort_order: items[index].sort_order }).eq("id", swap.id);
    void onChanged();
  }

  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="text-lg font-bold">{day.short_label || day.name}</div>
        <Link className="text-sm font-bold text-teal" href={`/workouts/day/${day.id}`}>معاينة الحصة</Link>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className="field w-auto" aria-label="اسم الحصة" value={name} onChange={(e) => setName(e.target.value)} />
        <label className="text-sm"><input type="checkbox" checked={rest} onChange={(e) => setRest(e.target.checked)} /> راحة</label>
        <button className="btn btn-ghost" onClick={() => void saveDay()}>حفظ الحصة</button>
      </div>
      {day.notes ? <p className="mt-2 text-sm text-muted">{day.notes}</p> : null}
      {!rest ? (
        <>
          <ul className="mt-3 space-y-2">
            {items.map((item, index) => {
              const exercise = library.find((ex) => ex.id === item.exercise_id);
              const unit = item.rep_mode === "seconds" ? "ث" : "";
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-bg px-3 py-2 text-sm">
                  <span>{index + 1}. {exercise?.name ?? "تمرين"} · {item.target_sets}×{item.target_reps_min}-{item.target_reps_max}{unit}{item.per_side ? " لكل جهة" : ""}</span>
                  <span className="flex gap-1">
                    <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => void move(item.id, -1)}>أعلى</button>
                    <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => void move(item.id, 1)}>أسفل</button>
                    <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => startEdit(item)}>تعديل</button>
                    <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => void removeItem(item.id)}>حذف</button>
                  </span>
                </li>
              );
            })}
          </ul>
          <form onSubmit={addExercise} className="mt-3 grid gap-2 sm:grid-cols-3">
            <select className="field" value={selectedExerciseId} onChange={(e) => setExerciseId(e.target.value)}>
              {library.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
            </select>
            <input className="field" type="number" min="1" value={sets} onChange={(e) => setSets(e.target.value)} placeholder="مجموعات" />
            <input className="field" type="number" min="1" value={min} onChange={(e) => setMin(e.target.value)} placeholder="أقل تكرار" />
            <input className="field" type="number" min="1" value={max} onChange={(e) => setMax(e.target.value)} placeholder="أعلى تكرار" />
            <input className="field" type="number" step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="وزن مستهدف كجم" />
            <input className="field" type="number" value={restSec} onChange={(e) => setRestSec(e.target.value)} placeholder="راحة بالثواني" />
            <input className="field sm:col-span-2" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ملاحظة" />
            <button className="btn btn-primary">{editingId ? "حفظ التعديل" : "إضافة للترتيب"}</button>
          </form>
        </>
      ) : null}
    </div>
  );
}
