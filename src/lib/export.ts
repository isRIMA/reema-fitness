import ExcelJS from "exceljs";
import type { SupabaseClient } from "@supabase/supabase-js";

export const EXPORT_TABLES = [
  "profiles",
  "foods",
  "recipes",
  "recipe_ingredients",
  "meal_entries",
  "favorite_meals",
  "favorite_meal_items",
  "body_logs",
  "custom_measurement_defs",
  "custom_measurement_values",
  "inbody_reports",
  "exercises",
  "workout_plans",
  "workout_plan_days",
  "workout_plan_exercises",
  "workout_sessions",
  "workout_session_exercises",
  "workout_sets",
  "day_notes",
  "cardio_logs",
  "cardio_rounds",
  "daily_steps",
] as const;

export type BackupPayload = {
  version: 1;
  exported_at: string;
  tables: Record<string, Record<string, unknown>[]>;
};

export async function loadBackup(supabase: SupabaseClient): Promise<BackupPayload> {
  const tables: Record<string, Record<string, unknown>[]> = {};
  for (const table of EXPORT_TABLES) {
    const rows: Record<string, unknown>[] = [];
    let from = 0;
    for (;;) {
      const { data, error } = await supabase.from(table).select("*").range(from, from + 999);
      if (error) throw error;
      const chunk = (data ?? []) as Record<string, unknown>[];
      rows.push(...chunk);
      if (chunk.length < 1000) break;
      from += 1000;
    }
    tables[table] = rows;
  }
  return { version: 1, exported_at: new Date().toISOString(), tables };
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const text = value == null ? "" : String(value);
    return `"${text.replaceAll('"', '""')}"`;
  };
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

export async function toXlsx(rows: Record<string, unknown>[], sheetName: string): Promise<Blob> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31));
  if (rows.length) {
    const headers = Object.keys(rows[0]);
    sheet.addRow(headers);
    for (const row of rows) sheet.addRow(headers.map((header) => row[header] ?? ""));
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

const INSERT_ORDER = EXPORT_TABLES.filter((table) => table !== "profiles");

export function validateBackup(payload: unknown): BackupPayload {
  if (!payload || typeof payload !== "object") throw new Error("ملف النسخة الاحتياطية غير صالح");
  const data = payload as BackupPayload;
  if (data.version !== 1 || !data.tables || typeof data.tables !== "object") {
    throw new Error("إصدار النسخة الاحتياطية غير مدعوم");
  }
  for (const table of EXPORT_TABLES) {
    if (data.tables[table] && !Array.isArray(data.tables[table])) {
      throw new Error(`جدول ${table} غير صالح`);
    }
  }
  return data;
}

export async function restoreBackup(supabase: SupabaseClient, userId: string, payload: BackupPayload) {
  for (const table of [...INSERT_ORDER].reverse()) {
    const { error } = await supabase.from(table).delete().eq("user_id", userId);
    if (error) throw error;
  }

  const profile = payload.tables.profiles?.[0];
  if (profile) {
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = profile;
    void _id;
    void _c;
    void _u;
    const { error } = await supabase.from("profiles").update(rest).eq("id", userId);
    if (error) throw error;
  }

  for (const table of INSERT_ORDER) {
    const rows = (payload.tables[table] ?? []).map((row) => ({ ...row, user_id: userId }));
    if (!rows.length) continue;
    const { error } = await supabase.from(table).insert(rows);
    if (error) throw error;
  }
}
