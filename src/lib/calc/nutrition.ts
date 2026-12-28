import type { EntryBasis, Nutrients, QuantityUnit } from "@/lib/types";

export type ScaleInput = {
  basis: EntryBasis;
  quantity: number;
  unit: QuantityUnit;
  gramsPerServing?: number | null;
  base: Nutrients;
};

export function roundNutrient(value: number): number {
  return Math.round(value * 10) / 10;
}

export function scaleFactor(
  basis: EntryBasis,
  quantity: number,
  unit: QuantityUnit,
  gramsPerServing?: number | null,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("الكمية يجب أن تكون أكبر من صفر");
  }

  if (basis === "manual") return 1;

  if (basis === "per_100g") {
    if (unit === "g") return quantity / 100;
    if (unit === "serving") {
      if (!gramsPerServing || gramsPerServing <= 0) {
        throw new Error("حدد وزن الحصة بالغرام لهذا الطعام");
      }
      return (quantity * gramsPerServing) / 100;
    }
    throw new Error("هذا الطعام محفوظ لكل 100 غرام، استخدم الغرام أو الحصة");
  }

  if (basis === "per_100ml") {
    if (unit === "ml") return quantity / 100;
    if (unit === "serving") {
      if (!gramsPerServing || gramsPerServing <= 0) {
        throw new Error("حدد حجم الحصة بالمليلتر لهذا الطعام");
      }
      return (quantity * gramsPerServing) / 100;
    }
    throw new Error("هذا الطعام محفوظ لكل 100 مل، استخدم المليلتر أو الحصة");
  }

  if (unit === "serving") return quantity;
  if ((unit === "g" || unit === "ml") && gramsPerServing && gramsPerServing > 0) {
    return quantity / gramsPerServing;
  }
  throw new Error("هذا الطعام محفوظ لكل حصة، استخدم الحصة أو أدخل حجم الحصة");
}

export function scaleNutrients(input: ScaleInput): Nutrients {
  const factor = scaleFactor(input.basis, input.quantity, input.unit, input.gramsPerServing);
  return {
    calories: roundNutrient(input.base.calories * factor),
    protein_g: roundNutrient(input.base.protein_g * factor),
    carbs_g: roundNutrient(input.base.carbs_g * factor),
    fat_g: roundNutrient(input.base.fat_g * factor),
  };
}

export function sumNutrients(items: Nutrients[]): Nutrients {
  return items.reduce(
    (acc, item) => ({
      calories: roundNutrient(acc.calories + Number(item.calories || 0)),
      protein_g: roundNutrient(acc.protein_g + Number(item.protein_g || 0)),
      carbs_g: roundNutrient(acc.carbs_g + Number(item.carbs_g || 0)),
      fat_g: roundNutrient(acc.fat_g + Number(item.fat_g || 0)),
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

export function remaining(consumed: number, target: number): number {
  return roundNutrient(target - consumed);
}

export function recipePerServing(ingredients: Nutrients[], servings: number): Nutrients {
  if (!servings || servings <= 0) throw new Error("عدد الحصص يجب أن يكون أكبر من صفر");
  const total = sumNutrients(ingredients);
  return {
    calories: roundNutrient(total.calories / servings),
    protein_g: roundNutrient(total.protein_g / servings),
    carbs_g: roundNutrient(total.carbs_g / servings),
    fat_g: roundNutrient(total.fat_g / servings),
  };
}

export function adherencePercent(consumed: number, target: number): number {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((consumed / target) * 100)));
}
