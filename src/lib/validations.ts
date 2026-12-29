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
