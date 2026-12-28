import type { ActivityLevel, Goal, Sex } from "@/lib/types";

const ACTIVITY: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export function mifflinStJeor(input: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  age: number;
}): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  return input.sex === "male" ? base + 5 : base - 161;
}

export function tdeeFromBmr(bmr: number, activity: ActivityLevel): number {
  return bmr * ACTIVITY[activity];
}

export type SuggestedTargets = {
  bmr: number;
  tdee: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  note: string;
};

export function suggestTargets(input: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  age: number;
  activity: ActivityLevel;
  goal: Goal;
  rateKgPerWeek: number;
}): SuggestedTargets {
  const bmr = mifflinStJeor(input);
  const tdee = tdeeFromBmr(bmr, input.activity);
  const rate = Math.abs(input.rateKgPerWeek || 0);
  const dailyFromRate = rate > 0 ? (rate * 7700) / 7 : 0;

  let calories = tdee;
  let note = "هدف الحفاظ: السعرات المقترحة تساوي احتياجك اليومي التقديري.";

  if (input.goal === "cut") {
    const deficit = dailyFromRate || 500;
    calories = tdee - deficit;
    note = "هدف التنشيف: عجز سعرات محسوب من معدل النزول الذي اخترته.";
  } else if (input.goal === "bulk") {
    const surplus = dailyFromRate || 300;
    calories = tdee + surplus;
    note = "هدف التضخيم: فائض سعرات محسوب من معدل الزيادة الذي اخترته.";
  } else if (input.goal === "recomposition") {
    calories = tdee - 200;
    note = "إعادة التكوين: عجز خفيف مع بروتين مرتفع، دون افتراض أن الوزن وحده يحدد النتيجة.";
  }

  calories = Math.max(1200, Math.round(calories));

  const proteinPerKg = input.goal === "cut" || input.goal === "recomposition" ? 2 : 1.8;
  const protein_g = Math.round(input.weightKg * proteinPerKg);
  const fat_g = Math.round((calories * 0.25) / 9);
  const carbs_g = Math.max(0, Math.round((calories - protein_g * 4 - fat_g * 9) / 4));

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calories,
    protein_g,
    carbs_g,
    fat_g,
    note,
  };
}
