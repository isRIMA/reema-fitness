"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { currentUserId } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { downloadBlob, EXPORT_TABLES, loadBackup, restoreBackup, toCsv, toXlsx, validateBackup } from "@/lib/export";

const LABELS: Record<string, string> = {
  profiles: "الملف الشخصي",
  foods: "الأطعمة",
  recipes: "الوصفات",
  recipe_ingredients: "مكونات الوصفات",
  meal_entries: "سجل التغذية",
  favorite_meals: "الوجبات المفضلة",
  favorite_meal_items: "أصناف الوجبات المفضلة",
  body_logs: "قياسات الجسم",
  custom_measurement_defs: "القياسات المخصصة",
  custom_measurement_values: "قيم القياسات المخصصة",
  inbody_reports: "تقارير InBody",
  exercises: "التمارين",
  workout_plans: "خطط التدريب",
  workout_plan_days: "أيام الخطط",
  workout_plan_exercises: "تمارين الخطط",
  workout_sessions: "جلسات التمرين",
  workout_session_exercises: "تمارين الجلسات",
  workout_sets: "المجموعات",
  day_notes: "ملاحظات الأيام",
  cardio_logs: "سجل الكارديو",
  cardio_rounds: "جولات السير",
  daily_steps: "الخطوات اليومية",
};

export default function DataPage() {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);

  async function exportTable(table: string, kind: "csv" | "xlsx") {
    setBusy(true);
    try {
      const supabase = createClient();
      const backup = await loadBackup(supabase);
      const rows = backup.tables[table] ?? [];
      if (kind === "csv") {
        downloadBlob(`${table}.csv`, new Blob(["\uFEFF" + toCsv(rows)], { type: "text/csv;charset=utf-8" }));
      } else {
        downloadBlob(`${table}.xlsx`, await toXlsx(rows, table));
      }
      toast("تم التصدير");
    } catch (err) {
      toast(errorMessage(err, "تعذر التصدير"), "err");
    } finally {
      setBusy(false);
    }
  }

  async function exportJson() {
    setBusy(true);
    try {
      const supabase = createClient();
      const backup = await loadBackup(supabase);
      downloadBlob("fitness-backup.json", new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
      toast("تم تنزيل النسخة الاحتياطية");
    } catch (err) {
      toast(errorMessage(err, "تعذر إنشاء النسخة"), "err");
    } finally {
      setBusy(false);
    }
  }

  async function importJson(file: File) {
    if (!confirm("الاستيراد سيستبدل بياناتك الحالية. هل تريد المتابعة؟")) return;
    setBusy(true);
    try {
      const payload = validateBackup(JSON.parse(await file.text()));
      const supabase = createClient();
      const userId = await currentUserId();
      await restoreBackup(supabase, userId, payload);
      toast("اكتمل الاستيراد");
    } catch (err) {
      toast(errorMessage(err, "تعذر الاستيراد"), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-center text-lg font-extrabold">البيانات والنسخ الاحتياطي</h1>
      <p className="text-sm text-muted">كل التصدير يخص بياناتك. ملفات InBody الخاصة لا تُضمَّن داخل JSON، وتبقى في التخزين.</p>
      <button className="btn btn-primary" disabled={busy} onClick={() => void exportJson()}>تنزيل نسخة JSON كاملة</button>
      <label className="btn btn-ghost inline-flex cursor-pointer">
        استيراد نسخة JSON
        <input className="hidden" type="file" accept="application/json" onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void importJson(file);
        }} />
      </label>
      <div className="space-y-2">
        {EXPORT_TABLES.map((table) => (
          <div key={table} className="card flex flex-wrap items-center justify-between gap-2 p-3">
            <span>{LABELS[table]}</span>
            <div className="flex gap-2">
              <button className="btn btn-ghost" disabled={busy} onClick={() => void exportTable(table, "csv")}>CSV</button>
              <button className="btn btn-ghost" disabled={busy} onClick={() => void exportTable(table, "xlsx")}>Excel</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
