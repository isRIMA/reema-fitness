export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type Goal = "maintain" | "cut" | "bulk" | "recomposition";
export type WeightUnit = "kg" | "lb";
export type LengthUnit = "cm" | "in";
export type ThemePref = "light" | "dark" | "system";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type FoodBasis = "per_100g" | "per_100ml" | "per_serving";
export type EntryBasis = FoodBasis | "manual";
export type QuantityUnit = "g" | "ml" | "serving";

export type Profile = {
  id: string;
  display_name: string | null;
  age: number | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  sex: Sex | null;
  activity_level: ActivityLevel | null;
  goal: Goal;
  goal_rate_kg_per_week: number;
  calorie_target: number;
  protein_target_g: number;
  carbs_target_g: number;
  fat_target_g: number;
  weight_unit: WeightUnit;
  length_unit: LengthUnit;
  week_start_day: number;
  theme: ThemePref;
  reminder_enabled: boolean;
  reminder_time: string | null;
  reminder_nutrition: boolean;
  reminder_workout: boolean;
  reminder_weight: boolean;
  steps_goal: number;
};

export type CardioType =
  | "treadmill_intervals"
  | "treadmill"
  | "walking"
  | "brisk_walking"
  | "running"
  | "cycling"
  | "elliptical"
  | "stairs"
  | "jump_rope"
  | "swimming"
  | "other";

export type CardioLog = {
  id: string;
  user_id: string;
  logged_on: string;
  cardio_type: CardioType;
  custom_name: string | null;
  duration_minutes: number;
  distance_km: number | null;
  calories_burned: number | null;
  incline_or_speed: string | null;
  notes: string | null;
  floors_climbed: number | null;
  jump_count: number | null;
};

export type CardioRoundKind = "fast" | "slow";

export type CardioRound = {
  id: string;
  user_id: string;
  cardio_log_id: string;
  sort_order: number;
  kind: CardioRoundKind | null;
  duration_minutes: number;
  speed_kmh: number | null;
  incline: string | null;
  difficulty_level: number | null;
};

export type DailySteps = {
  id: string;
  user_id: string;
  step_date: string;
  steps: number;
};

export type Food = {
  id: string;
  user_id: string;
  name: string;
  basis: FoodBasis;
  serving_label: string | null;
  grams_per_serving: number | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  is_favorite: boolean;
  notes: string | null;
};

export type Recipe = {
  id: string;
  user_id: string;
  name: string;
  servings: number;
  notes: string | null;
  is_favorite: boolean;
};

export type RecipeIngredient = {
  id: string;
  recipe_id: string;
  user_id: string;
  food_id: string | null;
  name: string;
  quantity: number;
  unit: QuantityUnit;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sort_order: number;
};

export type MealEntry = {
  id: string;
  user_id: string;
  entry_date: string;
  meal_type: MealType;
  food_id: string | null;
  recipe_id: string | null;
  name: string;
  quantity: number;
  unit: QuantityUnit;
  basis: EntryBasis;
  base_calories: number | null;
  base_protein_g: number | null;
  base_carbs_g: number | null;
  base_fat_g: number | null;
  grams_per_serving: number | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  notes: string | null;
};

export type FavoriteMeal = {
  id: string;
  user_id: string;
  name: string;
  meal_type: MealType;
};

export type FavoriteMealItem = {
  id: string;
  favorite_meal_id: string;
  user_id: string;
  food_id: string | null;
  recipe_id: string | null;
  name: string;
  quantity: number;
  unit: QuantityUnit;
  basis: EntryBasis;
  base_calories: number | null;
  base_protein_g: number | null;
  base_carbs_g: number | null;
  base_fat_g: number | null;
  grams_per_serving: number | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sort_order: number;
};

export type BodyLog = {
  id: string;
  user_id: string;
  logged_on: string;
  weight_kg: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  abdomen_cm: number | null;
  hips_cm: number | null;
  right_arm_cm: number | null;
  left_arm_cm: number | null;
  right_thigh_cm: number | null;
  left_thigh_cm: number | null;
  notes: string | null;
  created_at: string;
};

export type CustomMeasurementDef = {
  id: string;
  user_id: string;
  name: string;
  unit: "cm" | "kg" | "percent" | "other";
};

export type CustomMeasurementValue = {
  id: string;
  body_log_id: string;
  def_id: string;
  user_id: string;
  value: number;
};

export type InbodyReport = {
  id: string;
  user_id: string;
  report_date: string;
  file_path: string | null;
  file_name: string | null;
  file_mime: string | null;
  weight_kg: number | null;
  smm_kg: number | null;
  body_fat_mass_kg: number | null;
  pbf: number | null;
  bmi: number | null;
  total_body_water_l: number | null;
  protein_kg: number | null;
  minerals_kg: number | null;
  visceral_fat_level: number | null;
  inbody_score: number | null;
  notes: string | null;
  ocr_text: string | null;
};

export type Exercise = {
  id: string;
  user_id: string;
  name: string;
  target_muscle: string | null;
  media_url: string | null;
  media_path: string | null;
  image_credit: string | null;
  instructions: string | null;
};

export type WorkoutPlan = {
  id: string;
  user_id: string;
  name: string;
  is_active: boolean;
  archived_at: string | null;
  notes: string | null;
  created_at: string;
};

export type WorkoutPlanDay = {
  id: string;
  plan_id: string;
  user_id: string;
  weekday: number | null;
  name: string;
  is_rest: boolean;
  sort_order: number;
  short_label: string | null;
  notes: string | null;
  cardio_note: string | null;
};

export type RepMode = "reps" | "seconds";

export type WorkoutPlanExercise = {
  id: string;
  plan_day_id: string;
  user_id: string;
  exercise_id: string;
  sort_order: number;
  target_sets: number;
  target_reps_min: number;
  target_reps_max: number;
  target_weight_kg: number | null;
  rest_seconds: number;
  notes: string | null;
  rep_mode: RepMode;
  per_side: boolean;
  alternative: string | null;
  load_increment_min_kg: number | null;
  load_increment_max_kg: number | null;
  target_rir_min: number | null;
  target_rir_max: number | null;
};

export type WorkoutSession = {
  id: string;
  user_id: string;
  plan_id: string | null;
  plan_day_id: string | null;
  plan_name: string | null;
  day_name: string | null;
  session_date: string;
  started_at: string;
  completed_at: string | null;
  status: "in_progress" | "completed" | "cancelled";
  notes: string | null;
};

export type WorkoutSessionExercise = {
  id: string;
  session_id: string;
  user_id: string;
  exercise_id: string | null;
  name: string;
  target_muscle: string | null;
  media_url: string | null;
  media_path: string | null;
  image_credit: string | null;
  sort_order: number;
  target_sets: number;
  target_reps_min: number;
  target_reps_max: number;
  target_weight_kg: number | null;
  rest_seconds: number;
  notes: string | null;
  rep_mode: RepMode;
  per_side: boolean;
  alternative: string | null;
  load_increment_min_kg: number | null;
  load_increment_max_kg: number | null;
  target_rir_min: number | null;
  target_rir_max: number | null;
};

export type WorkoutSet = {
  id: string;
  session_exercise_id: string;
  user_id: string;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  rpe: number | null;
  rir: number | null;
  good_form: boolean | null;
  is_done: boolean;
  notes: string | null;
  completed_at: string | null;
};

export type Nutrients = {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "فطور",
  lunch: "غداء",
  dinner: "عشاء",
  snack: "سناك",
};

export const WEEKDAY_LABELS = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

export const BODY_FIELDS = [
  { key: "weight_kg", label: "الوزن", kind: "weight" as const },
  { key: "chest_cm", label: "الصدر", kind: "length" as const },
  { key: "waist_cm", label: "الخصر", kind: "length" as const },
  { key: "abdomen_cm", label: "البطن", kind: "length" as const },
  { key: "hips_cm", label: "الأرداف", kind: "length" as const },
  { key: "right_arm_cm", label: "الذراع الأيمن", kind: "length" as const },
  { key: "left_arm_cm", label: "الذراع الأيسر", kind: "length" as const },
  { key: "right_thigh_cm", label: "الفخذ الأيمن", kind: "length" as const },
  { key: "left_thigh_cm", label: "الفخذ الأيسر", kind: "length" as const },
] as const;

export const INBODY_FIELDS = [
  { key: "weight_kg", label: "الوزن", unit: "كغ" },
  { key: "smm_kg", label: "الكتلة العضلية الهيكلية", unit: "كغ" },
  { key: "body_fat_mass_kg", label: "كتلة الدهون", unit: "كغ" },
  { key: "pbf", label: "نسبة الدهون", unit: "%" },
  { key: "bmi", label: "مؤشر كتلة الجسم", unit: "" },
  { key: "total_body_water_l", label: "ماء الجسم الكلي", unit: "لتر" },
  { key: "protein_kg", label: "البروتين", unit: "كغ" },
  { key: "minerals_kg", label: "المعادن", unit: "كغ" },
  { key: "visceral_fat_level", label: "مستوى الدهون الحشوية", unit: "" },
  { key: "inbody_score", label: "درجة InBody", unit: "" },
] as const;
