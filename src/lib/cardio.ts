import type { CardioLog, CardioType } from "@/lib/types";

export const CARDIO_TYPES: { id: CardioType; label: string }[] = [
  { id: "treadmill_intervals", label: "جولات سير" },
  { id: "treadmill", label: "جهاز السير" },
  { id: "walking", label: "مشي" },
  { id: "brisk_walking", label: "مشي سريع" },
  { id: "running", label: "جري" },
  { id: "cycling", label: "دراجة" },
  { id: "elliptical", label: "الأوبتكال" },
  { id: "stairs", label: "الدرج" },
  { id: "jump_rope", label: "نط حبل" },
  { id: "swimming", label: "سباحة" },
  { id: "other", label: "أخرى" },
];

export const CARDIO_LABELS: Record<CardioType, string> = Object.fromEntries(
  CARDIO_TYPES.map((item) => [item.id, item.label]),
) as Record<CardioType, string>;

export function cardioTitle(log: Pick<CardioLog, "cardio_type" | "custom_name">): string {
  if (log.cardio_type === "other") return log.custom_name?.trim() || "كارديو";
  return CARDIO_LABELS[log.cardio_type] ?? "كارديو";
}

export function stepsGoal(value: number | null | undefined): number {
  const goal = Number(value);
  return Number.isFinite(goal) && goal > 0 ? goal : 8000;
}

export function stepsPercent(steps: number, goal: number): number {
  if (!goal) return 0;
  return Math.max(0, Math.min(100, Math.round((steps / goal) * 100)));
}
