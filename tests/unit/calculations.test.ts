import { describe, expect, it } from "vitest";
import { recipePerServing, remaining, scaleNutrients, sumNutrients } from "../../src/lib/calc/nutrition";
import { mifflinStJeor, suggestTargets, tdeeFromBmr } from "../../src/lib/calc/tdee";
import { comparePerformance, epley1Rm, suggestProgression } from "../../src/lib/calc/progression";
import { formatLastTime } from "../../src/lib/exercise-media";
import { analyzeBodyComposition, delta } from "../../src/lib/calc/compare";
import { parseInbodyText } from "../../src/lib/ocr";
import { displayToKg, kgToDisplay } from "../../src/lib/units";
import { cardioTitle, stepsGoal, stepsPercent } from "../../src/lib/cardio";
import { generateIntervalRounds, parseDurationMinutes, roundsDuration, roundsSummary } from "../../src/lib/cardio-rounds";
import { cardioLogSchema, dailyStepsSchema } from "../../src/lib/validations";
import { dailyWorkoutGoalPercent, foodWorkoutStreak } from "../../src/lib/streak";
import { DAILY_MOTIVATIONS, motivationForDay, riyadhDayOfYear } from "../../src/lib/motivation";

describe("nutrition scaling", () => {
  it("scales a per-100g food to 150g", () => {
    const scaled = scaleNutrients({
      basis: "per_100g",
      quantity: 150,
      unit: "g",
      base: { calories: 200, protein_g: 10, carbs_g: 20, fat_g: 8 },
    });
    expect(scaled).toEqual({ calories: 300, protein_g: 15, carbs_g: 30, fat_g: 12 });
  });

  it("keeps manual values unchanged", () => {
    const scaled = scaleNutrients({
      basis: "manual",
      quantity: 1,
      unit: "serving",
      base: { calories: 420, protein_g: 30, carbs_g: 40, fat_g: 12 },
    });
    expect(scaled.calories).toBe(420);
  });

  it("treats a one-serving entry as the entered totals", () => {
    const scaled = scaleNutrients({
      basis: "per_serving",
      quantity: 1,
      unit: "serving",
      base: { calories: 247.5, protein_g: 46.5, carbs_g: 0, fat_g: 5.4 },
    });
    expect(scaled).toEqual({ calories: 247.5, protein_g: 46.5, carbs_g: 0, fat_g: 5.4 });
  });

  it("sums macros and remaining targets", () => {
    const total = sumNutrients([
      { calories: 300, protein_g: 15, carbs_g: 30, fat_g: 12 },
      { calories: 200, protein_g: 20, carbs_g: 10, fat_g: 5 },
    ]);
    expect(total.calories).toBe(500);
    expect(remaining(total.protein_g, 120)).toBe(85);
  });

  it("computes recipe nutrition per serving", () => {
    const per = recipePerServing(
      [
        { calories: 200, protein_g: 10, carbs_g: 20, fat_g: 4 },
        { calories: 100, protein_g: 8, carbs_g: 6, fat_g: 2 },
      ],
      2,
    );
    expect(per).toEqual({ calories: 150, protein_g: 9, carbs_g: 13, fat_g: 3 });
  });
});

describe("tdee suggestion", () => {
  it("uses Mifflin-St Jeor for a male", () => {
    expect(mifflinStJeor({ sex: "male", weightKg: 80, heightCm: 180, age: 30 })).toBe(1780);
    expect(tdeeFromBmr(1780, "sedentary")).toBeCloseTo(2136);
  });

  it("suggests a deficit for cutting and does not apply it automatically", () => {
    const suggestion = suggestTargets({
      sex: "male",
      weightKg: 80,
      heightCm: 180,
      age: 30,
      activity: "moderate",
      goal: "cut",
      rateKgPerWeek: 0.5,
    });
    expect(suggestion.tdee).toBe(Math.round(1780 * 1.55));
    expect(suggestion.calories).toBeLessThan(suggestion.tdee);
    expect(suggestion.protein_g).toBe(160);
  });
});

describe("progression", () => {
  const target = { sets: 3, repsMin: 8, repsMax: 12 };

  it("does not suggest more weight unless every target rep was hit", () => {
    const suggestion = suggestProgression(
      [
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: 7 },
        { reps: 11, weight_kg: 20, is_done: true, good_form: true, rpe: 8 },
        { reps: 10, weight_kg: 20, is_done: true, good_form: true, rpe: 8 },
      ],
      target,
    );
    expect(suggestion.action).toBe("increase_reps");
  });

  it("suggests weight increase only after all max reps and good form", () => {
    const suggestion = suggestProgression(
      [
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: 7 },
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: 8 },
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: 8 },
      ],
      target,
    );
    expect(suggestion.action).toBe("increase_weight");
  });

  it("holds weight when form was poor even if reps were hit", () => {
    const suggestion = suggestProgression(
      [
        { reps: 12, weight_kg: 20, is_done: true, good_form: false, rpe: 7 },
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: 7 },
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: 7 },
      ],
      target,
    );
    expect(suggestion.action).toBe("hold");
  });

  it("compares previous and current performance", () => {
    expect(comparePerformance({ weight: 20, reps: 10 }, { weight: 20, reps: 12 })).toContain("تكرارات أكثر");
    expect(epley1Rm(20, 10)).toBeCloseTo(26.7);
  });

  it("holds the weight when the last reps were taken to failure", () => {
    const suggestion = suggestProgression(
      [
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: null, rir: 0 },
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: null, rir: 1 },
        { reps: 12, weight_kg: 20, is_done: true, good_form: true, rpe: null, rir: 1 },
      ],
      target,
    );
    expect(suggestion.action).toBe("hold");
  });

  it("formats last time for the set logger", () => {
    expect(formatLastTime(20, 10)).toBe("آخر مرة: 20 كجم × 10");
  });
});

describe("comparisons and inbody analysis", () => {
  it("computes absolute and percent change", () => {
    expect(delta(82, 80)).toEqual({ absolute: 2, percent: 2.5 });
  });

  it("does not treat weight gain as fat gain when muscle rose and fat fell", () => {
    const text = analyzeBodyComposition(
      { weight_kg: 81, smm_kg: 35, body_fat_mass_kg: 16, pbf: 19.8 },
      { weight_kg: 80, smm_kg: 34, body_fat_mass_kg: 17, pbf: 21.2 },
    );
    expect(text).toContain("الكتلة العضلية ارتفعت");
    expect(text).toContain("الدهون انخفضت");
  });

  it("parses inbody labels from extracted text", () => {
    const parsed = parseInbodyText("Weight 80.2\nSMM 34.1\nBody Fat Mass 16.4\nPBF 20.4\nBMI 24.7\nInBody Score 78");
    expect(parsed.weight_kg).toBe(80.2);
    expect(parsed.smm_kg).toBe(34.1);
    expect(parsed.pbf).toBe(20.4);
  });
});

describe("units", () => {
  it("stores metric and converts for display", () => {
    expect(kgToDisplay(10, "lb")).toBeCloseTo(22.046, 2);
    expect(displayToKg(22.046226218, "lb")).toBeCloseTo(10, 3);
  });
});

describe("cardio and steps", () => {
  it("uses a custom cardio name and a default steps goal", () => {
    expect(cardioTitle({ cardio_type: "walking", custom_name: null })).toBe("مشي");
    expect(cardioTitle({ cardio_type: "other", custom_name: "مشي بميل" })).toBe("مشي بميل");
    expect(stepsGoal(undefined)).toBe(8000);
    expect(stepsPercent(4000, 8000)).toBe(50);
  });

  it("requires duration and a custom name for other cardio", () => {
    expect(cardioLogSchema.safeParse({ cardio_type: "walking", duration_minutes: 20 }).success).toBe(true);
    expect(cardioLogSchema.safeParse({ cardio_type: "other", duration_minutes: 20 }).success).toBe(false);
    expect(dailyStepsSchema.safeParse({ steps: 3695 }).success).toBe(true);
    expect(dailyStepsSchema.safeParse({ steps: -1 }).success).toBe(false);
  });

  it("builds treadmill interval totals and a rounds summary", () => {
    expect(parseDurationMinutes("1:30")).toBe(1.5);
    expect(parseDurationMinutes("1.5")).toBe(1.5);
    const rounds = generateIntervalRounds({
      levelA: 8,
      minutesA: 1,
      levelB: 3,
      minutesB: 2,
      count: 3,
    });
    expect(rounds).toHaveLength(6);
    expect(roundsDuration(rounds.map((round) => ({ duration_minutes: Number(round.duration_minutes) })))).toBe(9);
    expect(roundsSummary(
      rounds.map((round) => ({
        duration_minutes: Number(round.duration_minutes),
        difficulty_level: Number(round.difficulty_level),
      })),
      { duration_minutes: 30, distance_km: 2.4, calories_burned: 210 },
    )).toBe("6 جولات · 30 د · لفل 3–8 · 2.4 كم · 210 سعرة");
  });
});

describe("dashboard goals", () => {
  it("counts strength and cardio as half of the daily workout goal", () => {
    expect(dailyWorkoutGoalPercent(true, false)).toBe(50);
    expect(dailyWorkoutGoalPercent(true, true)).toBe(100);
  });

  it("counts a streak ending yesterday when today is incomplete", () => {
    expect(foodWorkoutStreak(["2026-12-27", "2026-12-28"], "2026-12-29")).toBe(2);
    expect(foodWorkoutStreak(["2026-12-28", "2026-12-29"], "2026-12-29")).toBe(2);
  });
});

describe("daily motivation", () => {
  it("keeps at least 60 short lines and picks one by the Riyadh day", () => {
    expect(DAILY_MOTIVATIONS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(DAILY_MOTIVATIONS).size).toBe(DAILY_MOTIVATIONS.length);
    const morning = new Date("2026-12-29T06:00:00+03:00");
    const night = new Date("2026-12-29T23:30:00+03:00");
    const nextDay = new Date("2026-12-30T00:30:00+03:00");
    expect(motivationForDay(morning)).toBe(motivationForDay(night));
    expect(motivationForDay(morning)).toBe(DAILY_MOTIVATIONS[riyadhDayOfYear(morning) % DAILY_MOTIVATIONS.length]);
    expect(motivationForDay(nextDay)).not.toBe(motivationForDay(morning));
  });
});
