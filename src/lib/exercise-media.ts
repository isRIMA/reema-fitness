export type ExerciseImageCredit = {
  file: string;
  exercise: string;
  author: string;
  license: string;
  source: string;
};

export const EXERCISE_IMAGE_CREDITS: ExerciseImageCredit[] = [
  { file: "/exercises/incline-dumbbell-press.jpg", exercise: "Incline Bench Press - Dumbbell", author: "Everkinetic", license: "CC BY-SA 3.0", source: "https://wger.de" },
  { file: "/exercises/lat-pulldown.jpg", exercise: "Lat pulldown", author: "GeorgeStepanek", license: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:PulldownMachineExercise.JPG" },
  { file: "/exercises/seated-cable-row.jpg", exercise: "Seated Cable Row", author: "Franpol", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/lateral-raises.jpg", exercise: "Lateral Raises", author: "Everkinetic", license: "CC BY-SA 3.0", source: "https://wger.de" },
  { file: "/exercises/triceps-pushdown.jpg", exercise: "Triceps Pushdown", author: "anto.kreegyr", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/dead-bug.svg", exercise: "Dead Bug", author: "رسم توضيحي أصلي للتطبيق", license: "استخدام داخل التطبيق", source: "لا توجد صورة مرخّصة في المصادر المستخدمة" },
  { file: "/exercises/squat.jpg", exercise: "Barbell Full Squat", author: "Workout Guru", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/romanian-deadlift.jpg", exercise: "Romanian Deadlift", author: "غير مذكور في wger", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/lying-leg-curl.jpg", exercise: "Leg Curls (laying)", author: "gustavo5", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/walking-lunges.jpg", exercise: "Dumbbell Lunges Walking", author: "nishant0712", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/leg-extension.jpg", exercise: "Leg Extension", author: "gustavo5", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/hip-abduction.jpg", exercise: "Machine Hip Abduction", author: "غير مذكور في wger", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/shoulder-press.jpg", exercise: "Shoulder Press, Dumbbells", author: "Everkinetic", license: "CC BY-SA 3.0", source: "https://wger.de" },
  { file: "/exercises/straight-arm-pulldown.jpg", exercise: "Straight-Arm Pulldown (Cable)", author: "barry", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/push-ups.jpg", exercise: "Push-Up", author: "Settebello", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/face-pull.jpg", exercise: "Face pull", author: "54str", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/cable-biceps-curl.jpg", exercise: "Biceps Curl With Cable", author: "Everkinetic", license: "CC BY-SA 3.0", source: "https://wger.de" },
  { file: "/exercises/plank.jpg", exercise: "Plank", author: "utkb", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/hip-thrust.jpg", exercise: "Dumbbell Hip Thrust", author: "AlucardEvil40", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/leg-press.jpg", exercise: "Leg Press", author: "غير مذكور في wger", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/leg-curl.jpg", exercise: "Leg Curls (sitting)", author: "gustavo5", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/bulgarian-split-squat.jpg", exercise: "Bulgarian split squats", author: "Franpol", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/hip-adduction.jpg", exercise: "Seated Hip Adduction", author: "غير مذكور في wger", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/goblet-squat.jpg", exercise: "Dumbbell Goblet Squat", author: "philip", license: "CC BY-SA 4.0", source: "https://wger.de" },
  { file: "/exercises/reverse-lunge.jpg", exercise: "Reverse lunges", author: "philip", license: "CC BY-SA 4.0", source: "https://wger.de" },
];

export function creditForMedia(mediaUrl: string | null | undefined): string | null {
  if (!mediaUrl) return null;
  const found = EXERCISE_IMAGE_CREDITS.find((item) => item.file === mediaUrl);
  if (!found) return null;
  return `${found.author} · ${found.license} · ${found.source}`;
}

export function formatLastTime(weightKg: number | null, reps: number | null, repMode: "reps" | "seconds" = "reps"): string {
  if (reps == null && weightKg == null) return "لا يوجد سجل سابق";
  if (repMode === "seconds") return `آخر مرة: ${reps ?? "—"} ثانية`;
  if (weightKg == null) return `آخر مرة: ${reps ?? "—"} تكرار`;
  return `آخر مرة: ${weightKg} كجم × ${reps ?? "—"}`;
}

export function targetLabel(min: number, max: number, repMode: "reps" | "seconds", perSide: boolean): string {
  const unit = repMode === "seconds" ? "ثانية" : "تكرار";
  const side = perSide ? " لكل جهة" : "";
  return `الهدف: ${min}–${max} ${unit}${side}`;
}
