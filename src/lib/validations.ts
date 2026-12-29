import { z } from "zod";

export const mealEntrySchema = z.object({
  name: z.string().trim().min(1, "اسم الطعام مطلوب"),
  quantity: z.coerce.number().positive("الكمية يجب أن تكون أكبر من صفر"),
  unit: z.enum(["g", "ml", "serving"]),
  meal_type: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  calories: z.coerce.number().min(0),
  protein_g: z.coerce.number().min(0),
  carbs_g: z.coerce.number().min(0),
  fat_g: z.coerce.number().min(0),
});

export const profileTargetsSchema = z.object({
  calorie_target: z.coerce.number().int().positive(),
  protein_target_g: z.coerce.number().min(0),
  carbs_target_g: z.coerce.number().min(0),
  fat_target_g: z.coerce.number().min(0),
});

export const cardioLogSchema = z.object({
  cardio_type: z.enum([
    "treadmill_intervals",
    "treadmill",
    "walking",
    "brisk_walking",
    "running",
    "cycling",
    "elliptical",
    "stairs",
    "jump_rope",
    "swimming",
    "other",
  ]),
  custom_name: z.string().trim().optional(),
  duration_minutes: z.coerce.number().positive("المدة يجب أن تكون أكبر من صفر"),
  distance_km: z.coerce.number().min(0).optional().nullable(),
  calories_burned: z.coerce.number().min(0).optional().nullable(),
  incline_or_speed: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
}).superRefine((value, ctx) => {
  if (value.cardio_type === "other" && !value.custom_name) {
    ctx.addIssue({ code: "custom", message: "اكتبي اسم الكارديو", path: ["custom_name"] });
  }
});

export const dailyStepsSchema = z.object({
  steps: z.coerce.number().int("الخطوات يجب أن تكون رقماً صحيحاً").min(0, "الخطوات لا يمكن أن تكون سالبة"),
});
