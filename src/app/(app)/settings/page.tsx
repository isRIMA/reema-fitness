"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { errorMessage } from "@/lib/errors";
import { profileTargetsSchema } from "@/lib/validations";
import { suggestTargets, type SuggestedTargets } from "@/lib/calc/tdee";
import { displayToCm, displayToKg, kgToDisplay, cmToDisplay, lengthUnitLabel, weightUnitLabel } from "@/lib/units";
import type { ActivityLevel, Goal, LengthUnit, Profile, Sex, ThemePref, WeightUnit } from "@/lib/types";

export default function SettingsPage() {
  const { profile } = useApp();
  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;
  return <SettingsForm key={profile.id} profile={profile} />;
}

function SettingsForm({ profile }: { profile: Profile }) {
  const { refreshProfile, toast, setThemePref } = useApp();
  const [form, setForm] = useState<Partial<Profile>>(profile);
  const [suggestion, setSuggestion] = useState<SuggestedTargets | null>(null);
  const [saving, setSaving] = useState(false);

  function set<K extends keyof Profile>(key: K, value: Profile[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function computeSuggestion() {
    if (!form.sex || !form.age || !form.height_cm || !form.current_weight_kg || !form.activity_level || !form.goal) {
      toast("أكمل العمر والطول والوزن والجنس ومستوى النشاط أولاً", "err");
      return;
    }
    setSuggestion(suggestTargets({
      sex: form.sex,
      age: Number(form.age),
      heightCm: Number(form.height_cm),
      weightKg: Number(form.current_weight_kg),
      activity: form.activity_level,
      goal: form.goal,
      rateKgPerWeek: Number(form.goal_rate_kg_per_week || 0),
    }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    const parsed = profileTargetsSchema.safeParse({
      calorie_target: form.calorie_target,
      protein_target_g: form.protein_target_g,
      carbs_target_g: form.carbs_target_g,
      fat_target_g: form.fat_target_g,
    });
    if (!parsed.success) {
      toast(parsed.error.issues[0]?.message || "تحقق من الأهداف الغذائية", "err");
      return;
    }
    if (!form.steps_goal || Number(form.steps_goal) <= 0) {
      toast("هدف الخطوات يجب أن يكون أكبر من صفر", "err");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("profiles").update({
        display_name: form.display_name,
        age: form.age,
        height_cm: form.height_cm,
        current_weight_kg: form.current_weight_kg,
        sex: form.sex,
        activity_level: form.activity_level,
        goal: form.goal,
        goal_rate_kg_per_week: form.goal_rate_kg_per_week,
        calorie_target: form.calorie_target,
        protein_target_g: form.protein_target_g,
        carbs_target_g: form.carbs_target_g,
        fat_target_g: form.fat_target_g,
        steps_goal: form.steps_goal ?? 8000,
        weight_unit: form.weight_unit,
        length_unit: form.length_unit,
        week_start_day: form.week_start_day,
        theme: form.theme,
        reminder_enabled: form.reminder_enabled,
        reminder_time: form.reminder_time,
        reminder_nutrition: form.reminder_nutrition,
        reminder_workout: form.reminder_workout,
        reminder_weight: form.reminder_weight,
      }).eq("id", profile.id);
      if (error) throw error;
      if (form.theme) setThemePref(form.theme);
      await refreshProfile();
      toast("حُفظت الإعدادات");
    } catch (err) {
      toast(errorMessage(err, "تعذر الحفظ"), "err");
    } finally {
      setSaving(false);
    }
  }

  async function enableReminders() {
    if (!("Notification" in window)) {
      toast("هذا المتصفح لا يدعم الإشعارات", "err");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      toast("لم يُمنح إذن الإشعارات. لن يعمل التذكير.", "err");
      set("reminder_enabled", false);
      return;
    }
    set("reminder_enabled", true);
    toast("التذكير يعمل أثناء فتح المتصفح في الوقت المحدد");
  }

  const weightUnit = (form.weight_unit ?? "kg") as WeightUnit;
  const lengthUnit = (form.length_unit ?? "cm") as LengthUnit;

  return (
    <form onSubmit={save} className="space-y-4 pb-8">
      <h1 className="text-center text-lg font-extrabold">الإعدادات والأهداف</h1>
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">الخطط ومكتبة التمارين</h2>
        <p className="text-sm text-muted">إدارة الخطط ومكتبة التمارين من هنا.</p>
        <div className="flex flex-wrap gap-2">
          <Link className="btn btn-ghost" href="/workouts/plans">الخطط</Link>
          <Link className="btn btn-ghost" href="/workouts/exercises">مكتبة التمارين</Link>
        </div>
      </section>
      <section className="card grid gap-3 p-4 sm:grid-cols-2">
        <label className="text-sm">الاسم<input className="field mt-1" value={form.display_name ?? ""} onChange={(e) => set("display_name", e.target.value)} /></label>
        <label className="text-sm">العمر<input className="field mt-1" type="number" value={form.age ?? ""} onChange={(e) => set("age", e.target.value ? Number(e.target.value) : null)} /></label>
        <label className="text-sm">الطول ({lengthUnitLabel(lengthUnit)})
          <input className="field mt-1" type="number" step="0.1" value={form.height_cm == null ? "" : String(Math.round((cmToDisplay(form.height_cm, lengthUnit) ?? 0) * 10) / 10)} onChange={(e) => set("height_cm", e.target.value ? displayToCm(Number(e.target.value), lengthUnit) : null)} />
        </label>
        <label className="text-sm">الوزن الحالي ({weightUnitLabel(weightUnit)})
          <input className="field mt-1" type="number" step="0.1" value={form.current_weight_kg == null ? "" : String(Math.round((kgToDisplay(form.current_weight_kg, weightUnit) ?? 0) * 10) / 10)} onChange={(e) => set("current_weight_kg", e.target.value ? displayToKg(Number(e.target.value), weightUnit) : null)} />
        </label>
        <label className="text-sm">الجنس
          <select className="field mt-1" value={form.sex ?? ""} onChange={(e) => set("sex", (e.target.value || null) as Sex | null)}>
            <option value="">اختر</option>
            <option value="male">ذكر</option>
            <option value="female">أنثى</option>
          </select>
        </label>
        <label className="text-sm">مستوى النشاط
          <select className="field mt-1" value={form.activity_level ?? ""} onChange={(e) => set("activity_level", (e.target.value || null) as ActivityLevel | null)}>
            <option value="">اختر</option>
            <option value="sedentary">خامل</option>
            <option value="light">خفيف</option>
            <option value="moderate">متوسط</option>
            <option value="active">نشط</option>
            <option value="very_active">نشط جداً</option>
          </select>
        </label>
        <label className="text-sm">الهدف
          <select className="field mt-1" value={form.goal ?? "maintain"} onChange={(e) => { set("goal", e.target.value as Goal); setSuggestion(null); }}>
            <option value="maintain">حفاظ</option>
            <option value="cut">تنشيف</option>
            <option value="bulk">تضخيم</option>
            <option value="recomposition">إعادة تكوين</option>
          </select>
        </label>
        <label className="text-sm">معدل التغير كغ/أسبوع<input className="field mt-1" type="number" step="0.1" value={form.goal_rate_kg_per_week ?? 0} onChange={(e) => set("goal_rate_kg_per_week", Number(e.target.value))} /></label>
      </section>

      <section className="card p-4">
        <h2 className="font-bold">اقتراح الأهداف الغذائية</h2>
        <p className="mt-1 text-sm text-muted">يُحسب الاقتراح بمعادلة Mifflin-St Jeor، ولا يُطبَّق إلا بعد موافقتك.</p>
        <button type="button" className="btn btn-ghost mt-3" onClick={computeSuggestion}>احسب اقتراحاً</button>
        {suggestion ? (
          <div className="mt-3 rounded-2xl bg-teal-soft p-3 text-sm">
            <p>{suggestion.note}</p>
            <p className="mt-1">BMR {suggestion.bmr} · TDEE {suggestion.tdee}</p>
            <p>سعرات {suggestion.calories} · بروتين {suggestion.protein_g} · كارب {suggestion.carbs_g} · دهون {suggestion.fat_g}</p>
            <button
              type="button"
              className="btn btn-lime mt-3"
              onClick={() => {
                set("calorie_target", suggestion.calories);
                set("protein_target_g", suggestion.protein_g);
                set("carbs_target_g", suggestion.carbs_g);
                set("fat_target_g", suggestion.fat_g);
                toast("طُبّق الاقتراح في النموذج. احفظ الإعدادات لتثبيته.");
              }}
            >
              موافقة وتطبيق الاقتراح
            </button>
          </div>
        ) : null}
      </section>

      <section className="card grid gap-3 p-4 sm:grid-cols-2">
        <label className="text-sm">هدف السعرات<input className="field mt-1" type="number" value={form.calorie_target ?? 2000} onChange={(e) => set("calorie_target", Number(e.target.value))} /></label>
        <label className="text-sm">هدف البروتين<input className="field mt-1" type="number" step="0.1" value={form.protein_target_g ?? 120} onChange={(e) => set("protein_target_g", Number(e.target.value))} /></label>
        <label className="text-sm">هدف الكربوهيدرات<input className="field mt-1" type="number" step="0.1" value={form.carbs_target_g ?? 200} onChange={(e) => set("carbs_target_g", Number(e.target.value))} /></label>
        <label className="text-sm">هدف الدهون<input className="field mt-1" type="number" step="0.1" value={form.fat_target_g ?? 65} onChange={(e) => set("fat_target_g", Number(e.target.value))} /></label>
        <label className="text-sm">هدف الخطوات اليومية<input className="field mt-1" type="number" min="1" step="1" value={form.steps_goal ?? 8000} onChange={(e) => set("steps_goal", Number(e.target.value))} /></label>
        <label className="text-sm">وحدة الوزن
          <select className="field mt-1" value={weightUnit} onChange={(e) => set("weight_unit", e.target.value as WeightUnit)}>
            <option value="kg">كغ</option>
            <option value="lb">رطل</option>
          </select>
        </label>
        <label className="text-sm">وحدة الطول
          <select className="field mt-1" value={lengthUnit} onChange={(e) => set("length_unit", e.target.value as LengthUnit)}>
            <option value="cm">سم</option>
            <option value="in">إنش</option>
          </select>
        </label>
        <label className="text-sm">بداية الأسبوع
          <select className="field mt-1" value={form.week_start_day ?? 6} onChange={(e) => set("week_start_day", Number(e.target.value))}>
            <option value={6}>السبت</option>
            <option value={0}>الأحد</option>
            <option value={1}>الاثنين</option>
          </select>
        </label>
        <label className="text-sm">المظهر
          <select className="field mt-1" value={form.theme ?? "system"} onChange={(e) => set("theme", e.target.value as ThemePref)}>
            <option value="system">حسب النظام</option>
            <option value="light">فاتح</option>
            <option value="dark">داكن</option>
          </select>
        </label>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-bold">التذكيرات</h2>
        <p className="text-sm text-muted">التذكير يعمل داخل المتصفح بعد منح الإذن، وطالما الصفحة أو المتصفح يسمح بتشغيل المؤقت.</p>
        <label className="text-sm">الوقت<input className="field mt-1" type="time" value={form.reminder_time?.slice(0, 5) ?? ""} onChange={(e) => set("reminder_time", e.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.reminder_nutrition} onChange={(e) => set("reminder_nutrition", e.target.checked)} /> تذكير التغذية</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.reminder_workout} onChange={(e) => set("reminder_workout", e.target.checked)} /> تذكير التمرين</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.reminder_weight} onChange={(e) => set("reminder_weight", e.target.checked)} /> تذكير الوزن</label>
        <button type="button" className="btn btn-ghost" onClick={() => void enableReminders()}>تفعيل إشعارات المتصفح</button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.reminder_enabled} onChange={(e) => set("reminder_enabled", e.target.checked)} /> التذكير مفعّل</label>
      </section>

      <button className="btn btn-primary" disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ الإعدادات"}</button>
    </form>
  );
}
