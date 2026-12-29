"use client";

import { FormEvent, useState } from "react";
import { CARDIO_TYPES } from "@/lib/cardio";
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
};

export function emptyCardioDraft(): CardioDraft {
  return {
    cardio_type: "walking",
    custom_name: "",
    duration_minutes: "20",
    distance_km: "",
    calories_burned: "",
    incline_or_speed: "",
    notes: "",
  };
}

export function draftFromLog(log: CardioLog): CardioDraft {
  return {
    cardio_type: log.cardio_type,
    custom_name: log.custom_name ?? "",
    duration_minutes: String(log.duration_minutes ?? ""),
    distance_km: log.distance_km == null ? "" : String(log.distance_km),
    calories_burned: log.calories_burned == null ? "" : String(log.calories_burned),
    incline_or_speed: log.incline_or_speed ?? "",
    notes: log.notes ?? "",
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
  onSubmit: (payload: {
    cardio_type: CardioType;
    custom_name: string | null;
    duration_minutes: number;
    distance_km: number | null;
    calories_burned: number | null;
    incline_or_speed: string | null;
    notes: string | null;
  }) => Promise<void> | void;
}) {
  const [draft, setDraft] = useState<CardioDraft>(initial ?? emptyCardioDraft());
  const [error, setError] = useState("");

  function set<K extends keyof CardioDraft>(key: K, value: CardioDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = cardioLogSchema.safeParse({
      cardio_type: draft.cardio_type,
      custom_name: draft.custom_name,
      duration_minutes: draft.duration_minutes,
      distance_km: draft.distance_km === "" ? null : draft.distance_km,
      calories_burned: draft.calories_burned === "" ? null : draft.calories_burned,
      incline_or_speed: draft.incline_or_speed,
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
    });
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <label className="block text-sm">نوع الكارديو
        <select className="field mt-1" value={draft.cardio_type} onChange={(e) => set("cardio_type", e.target.value as CardioType)}>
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
      <label className="block text-sm">المدة بالدقائق
        <input className="field mt-1" type="number" min="0.5" step="0.5" value={draft.duration_minutes} onChange={(e) => set("duration_minutes", e.target.value)} />
      </label>
      <label className="block text-sm">المسافة كم (اختياري)
        <input className="field mt-1" type="number" min="0" step="0.01" value={draft.distance_km} onChange={(e) => set("distance_km", e.target.value)} />
      </label>
      <label className="block text-sm">السعرات المحروقة (اختياري)
        <input className="field mt-1" type="number" min="0" step="0.1" value={draft.calories_burned} onChange={(e) => set("calories_burned", e.target.value)} />
      </label>
      <label className="block text-sm">الميل أو السرعة (اختياري)
        <input className="field mt-1" value={draft.incline_or_speed} onChange={(e) => set("incline_or_speed", e.target.value)} placeholder="مثال: ميل 5 أو 6 كم/س" />
      </label>
      <label className="block text-sm">ملاحظة (اختياري)
        <textarea className="field mt-1" value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
      </label>
      {error ? <p className="text-sm text-coral">{error}</p> : null}
      <button className="btn btn-primary w-full" disabled={saving}>{saving ? "جارٍ الحفظ..." : submitLabel}</button>
    </form>
  );
}
