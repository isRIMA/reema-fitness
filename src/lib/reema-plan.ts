import type { SupabaseClient } from "@supabase/supabase-js";
import { creditForMedia } from "@/lib/exercise-media";
import type { Exercise, RepMode } from "@/lib/types";

export const REEMA_PLAN_NAME = "خطة ريما: علوي/سفلي";

type TemplateExercise = {
  key: string;
  name: string;
  muscle: string;
  image: string;
  instructions: string;
};

type TemplateItem = {
  key: string;
  sets: number;
  min: number;
  max: number;
  rest: number;
  repMode?: RepMode;
  perSide?: boolean;
  alternative?: string;
  notes?: string;
  incrementMin?: number;
  incrementMax?: number;
};

type TemplateDay = {
  shortLabel: string;
  name: string;
  notes: string;
  cardio: string;
  exercises: TemplateItem[];
};

const WARMUP_UPPER =
  "الإحماء 5–7 دقائق: 3 دقائق مشي سريع خفيف، ثم تدوير الأكتاف وBand Pull-Aparts. بعدها مجموعتا إحماء لأول تمرين مركب: 10 تكرارات بـ 50% من وزن العمل، ثم 5 تكرارات بـ 75%.";
const WARMUP_LOWER =
  "الإحماء 5–7 دقائق: 3 دقائق مشي سريع خفيف، ثم جسر الأرداف وفتح الورك و10 سكوات بوزن الجسم. بعدها مجموعتا إحماء لأول تمرين مركب: 10 تكرارات بـ 50% من وزن العمل، ثم 5 تكرارات بـ 75%.";

export const REEMA_EXERCISES: TemplateExercise[] = [
  { key: "incline", name: "ضغط صدر مائل بالدمبل", muscle: "صدر", image: "/exercises/incline-dumbbell-press.jpg", instructions: "Incline Dumbbell Press. يعوّض نقص الدفع ويسهّل التدرج في الأوزان." },
  { key: "pulldown", name: "سحب علوي للظهر", muscle: "ظهر", image: "/exercises/lat-pulldown.jpg", instructions: "Lat Pulldown. اسحبي للأسفل دون تأرجح، والمرفقان للأسفل." },
  { key: "row", name: "سحب جالس للكابل", muscle: "ظهر", image: "/exercises/seated-cable-row.jpg", instructions: "Seated Cable Row. ثبّتي الجذع واسحبي لوسط الظهر مع تقريب لوحي الكتف." },
  { key: "lateral", name: "رفرفة جانبية للكتف", muscle: "كتف", image: "/exercises/lateral-raises.jpg", instructions: "Lateral Raises. تحكم كامل في النزول ودون هز الجسم." },
  { key: "pushdown", name: "ترايسبس بالكابل", muscle: "ترايسبس", image: "/exercises/triceps-pushdown.jpg", instructions: "Cable Triceps Pushdown. ثبّتي المرفقين بجانب الجسم وافردي الحبل للأسفل." },
  { key: "deadbug", name: "ديد باغ", muscle: "بطن", image: "/exercises/dead-bug.svg", instructions: "Dead Bug. أسفل الظهر ملاصق للأرض طوال الحركة. 10–12 لكل جهة." },
  { key: "squat", name: "سكوات", muscle: "أرجل", image: "/exercises/squat.jpg", instructions: "Squat بالبار أو السميث أو الغوبلت. انزلي بمدى كامل وبتحكم." },
  { key: "rdl", name: "رفعة رومانية", muscle: "خلفيات وأرداف", image: "/exercises/romanian-deadlift.jpg", instructions: "Romanian Deadlift. حركة الورك للخلف مع إطالة الخلفيات والأرداف." },
  { key: "lyingcurl", name: "ثني الرجل منبطحة", muscle: "خلفيات", image: "/exercises/lying-leg-curl.jpg", instructions: "Lying Leg Curl. استلقي على الجهاز واثني الرجلين، ثم انزلي ببطء وتحكّم. يبني الخلفيات بدون ضغط على أسفل الظهر." },
  { key: "lunge", name: "اندفاع مشي أو سبليت سكوات", muscle: "أرجل", image: "/exercises/walking-lunges.jpg", instructions: "Walking Lunges / Split Squat. خطوة متوسطة وتحكم في النزول. 10 لكل رجل." },
  { key: "legext", name: "رفرفة أمامية للفخذ", muscle: "فخذ أمامي", image: "/exercises/leg-extension.jpg", instructions: "Leg Extension. ثبات ثانية في الأعلى لعزل الفخذ الأمامي." },
  { key: "abduction", name: "إبعاد الرجلين", muscle: "أرداف", image: "/exercises/hip-abduction.jpg", instructions: "Hip Abduction. للأرداف الجانبية وتناسق الحوض." },
  { key: "shoulder", name: "ضغط كتف بالدمبل", muscle: "كتف", image: "/exercises/shoulder-press.jpg", instructions: "Seated Dumbbell Shoulder Press. بديل آمن عن Upright Row." },
  { key: "straight", name: "سحب مستقيم بالكابل", muscle: "ظهر", image: "/exercises/straight-arm-pulldown.jpg", instructions: "Straight-Arm Cable Pulldown. ثني خفيف في المرفق واسحبي نحو الورك." },
  { key: "pushup", name: "بوش أب", muscle: "صدر", image: "/exercises/push-ups.jpg", instructions: "Push-ups بمدى كامل أو مائل. إذا وصلت 15 تكراراً بسهولة انتقلي للوضع الأرضي الكامل أو أضيفي وزناً." },
  { key: "facepull", name: "سحب كابل للوجه", muscle: "كتف خلفي", image: "/exercises/face-pull.jpg", instructions: "Cable Face Pull. يقوي الكتف الخلفي ويحمي المفصل. الصورة توضّح الحركة بحبل مقاومة." },
  { key: "curl", name: "بايسبس بالكابل", muscle: "بايسبس", image: "/exercises/cable-biceps-curl.jpg", instructions: "Cable Biceps Curl. نزول بطيء لمدة ثانيتين." },
  { key: "plank", name: "بلانك", muscle: "بطن", image: "/exercises/plank.jpg", instructions: "Plank مع شد الأرداف والبطن. لا تسمحي بتقوّس الظهر. 30–45 ثانية." },
  { key: "hipthrust", name: "هيب ثرست", muscle: "أرداف", image: "/exercises/hip-thrust.jpg", instructions: "Hip Thrust. توقفي ثانية في الأعلى مع شد كامل." },
  { key: "legpress", name: "ضغط أرجل أو غوبلت سكوات", muscle: "أرجل", image: "/exercises/leg-press.jpg", instructions: "Leg Press أو Goblet Squat. حمل آمن لبناء الساقين دون إجهاد إضافي لأسفل الظهر." },
  { key: "legcurl", name: "ثني خلفيات الفخذ", muscle: "خلفيات", image: "/exercises/leg-curl.jpg", instructions: "Seated أو Lying Leg Curl. تحكم في الإرجاع." },
  { key: "bulgarian", name: "بلغاريان سبليت سكوات أو اندفاع خلفي", muscle: "أرداف وأرجل", image: "/exercises/bulgarian-split-squat.jpg", instructions: "Bulgarian Split Squat أو Reverse Lunges. 10 لكل رجل." },
  { key: "adduction", name: "ضم الرجلين", muscle: "فخذ داخلي", image: "/exercises/hip-adduction.jpg", instructions: "Hip Adduction. تقوية الفخذ الداخلي واستقرار الركبة." },
  { key: "goblet", name: "غوبلت سكوات", muscle: "أرجل", image: "/exercises/goblet-squat.jpg", instructions: "بديل ضغط الأرجل." },
  { key: "reverse", name: "اندفاع خلفي", muscle: "أرجل", image: "/exercises/reverse-lunge.jpg", instructions: "بديل البلغاريان سبليت سكوات." },
];

export const REEMA_DAYS: TemplateDay[] = [
  {
    shortLabel: "علوي 1",
    name: "علوي 1",
    notes: WARMUP_UPPER,
    cardio: "بعد الحصة: 20 دقيقة مشي بميل.",
    exercises: [
      { key: "incline", sets: 3, min: 8, max: 10, rest: 120, incrementMin: 1, incrementMax: 2 },
      { key: "pulldown", sets: 3, min: 8, max: 12, rest: 120, incrementMin: 2.5, incrementMax: 5 },
      { key: "row", sets: 3, min: 10, max: 12, rest: 90, incrementMin: 2.5, incrementMax: 5 },
      { key: "lateral", sets: 3, min: 12, max: 15, rest: 60, incrementMin: 1, incrementMax: 2 },
      { key: "pushdown", sets: 3, min: 10, max: 12, rest: 60, incrementMin: 2.5, incrementMax: 5 },
      { key: "deadbug", sets: 2, min: 10, max: 12, rest: 60, perSide: true, notes: "لكل جهة" },
    ],
  },
  {
    shortLabel: "علوي 2",
    name: "علوي 2",
    notes: WARMUP_UPPER,
    cardio: "بعد الحصة: 20 دقيقة مشي.",
    exercises: [
      { key: "shoulder", sets: 3, min: 8, max: 10, rest: 120, incrementMin: 1, incrementMax: 2 },
      { key: "straight", sets: 3, min: 10, max: 12, rest: 90, incrementMin: 2.5, incrementMax: 5 },
      { key: "pushup", sets: 3, min: 8, max: 12, rest: 90, notes: "إذا سهلت 15 تكراراً انتقلي للأرض أو أضيفي وزناً." },
      { key: "facepull", sets: 3, min: 12, max: 15, rest: 60, incrementMin: 2.5, incrementMax: 5 },
      { key: "curl", sets: 3, min: 10, max: 12, rest: 60, incrementMin: 2.5, incrementMax: 5, notes: "نزول بطيء لثانيتين." },
      { key: "plank", sets: 2, min: 30, max: 45, rest: 60, repMode: "seconds" },
    ],
  },
  {
    shortLabel: "سفلي 1",
    name: "سفلي 1",
    notes: WARMUP_LOWER,
    cardio: "بعد الحصة: 20 دقيقة مشي خفيف أو راحة.",
    exercises: [
      { key: "squat", sets: 3, min: 6, max: 10, rest: 150, alternative: "بار أو سميث أو غوبلت", incrementMin: 2.5, incrementMax: 5 },
      { key: "lyingcurl", sets: 3, min: 10, max: 12, rest: 90, incrementMin: 2.5, incrementMax: 5, notes: "نزول بطيء وتحكّم، يبني الخلفيات بدون ضغط على أسفل الظهر" },
      { key: "lunge", sets: 3, min: 10, max: 10, rest: 90, perSide: true, alternative: "Walking Lunges أو Split Squat", incrementMin: 1, incrementMax: 2 },
      { key: "legext", sets: 3, min: 12, max: 15, rest: 75, incrementMin: 2.5, incrementMax: 5 },
      { key: "abduction", sets: 3, min: 12, max: 15, rest: 60, incrementMin: 2.5, incrementMax: 5 },
    ],
  },
  {
    shortLabel: "سفلي 2",
    name: "سفلي 2",
    notes: WARMUP_LOWER,
    cardio: "بعد الحصة: 20 دقيقة مشي خفيف أو راحة.",
    exercises: [
      { key: "hipthrust", sets: 3, min: 8, max: 10, rest: 150, incrementMin: 2.5, incrementMax: 5, notes: "ثبات ثانية في الأعلى." },
      { key: "legpress", sets: 3, min: 8, max: 12, rest: 120, alternative: "Leg Press أو Goblet Squat", incrementMin: 2.5, incrementMax: 5 },
      { key: "legcurl", sets: 3, min: 10, max: 12, rest: 90, alternative: "جالس أو مستلقٍ", incrementMin: 2.5, incrementMax: 5 },
      { key: "bulgarian", sets: 3, min: 10, max: 10, rest: 90, perSide: true, alternative: "Bulgarian Split Squat أو Reverse Lunges", incrementMin: 1, incrementMax: 2 },
      { key: "adduction", sets: 3, min: 12, max: 15, rest: 60, incrementMin: 2.5, incrementMax: 5 },
    ],
  },
];

export const REEMA_PLAN_NOTES = [
  "اختاري الحصة التي ستتمرنينها اليوم. لا يوجد يوم أسبوع ثابت.",
  "التدرج المزدوج: ابدئي بوزن يسمح بـ 8–9 تكرارات. عندما تصل كل المجموعات إلى أعلى المدى بأداء سليم، زيدي 2.5–5 كجم أو 1–2 كجم للدمبل وارجعي لأسفل المدى.",
  "أنهي كل مجموعة عمل ويتبقى معك 1–2 تكرار قبل الفشل.",
  "أيام الراحة في الخطة الأصلية: يوم استشفاء، ويوم مشي سريع 30 دقيقة، ويوم راحة كاملة. هذه ملاحظة وليست جدولاً إلزامياً.",
].join("\n");

export async function applyReemaPlan(supabase: SupabaseClient, userId: string): Promise<string> {
  const existing = await supabase
    .from("workout_plans")
    .select("id")
    .eq("name", REEMA_PLAN_NAME)
    .is("archived_at", null)
    .limit(1);
  if (existing.error) throw existing.error;
  if (existing.data?.[0]) {
    await activatePlan(supabase, userId, existing.data[0].id);
    return existing.data[0].id;
  }

  const library = await supabase.from("exercises").select("*");
  if (library.error) throw library.error;
  const byName = new Map(((library.data ?? []) as Exercise[]).map((item) => [item.name, item]));

  for (const exercise of REEMA_EXERCISES) {
    const current = byName.get(exercise.name);
    if (!current) {
      const inserted = await supabase.from("exercises").insert({
        user_id: userId,
        name: exercise.name,
        target_muscle: exercise.muscle,
        media_url: exercise.image,
        image_credit: creditForMedia(exercise.image),
        instructions: exercise.instructions,
      }).select("*").single();
      if (inserted.error || !inserted.data) throw inserted.error;
      byName.set(exercise.name, inserted.data as Exercise);
    } else if (!current.media_url && !current.media_path) {
      const updated = await supabase.from("exercises").update({
        media_url: exercise.image,
        image_credit: creditForMedia(exercise.image),
        instructions: current.instructions || exercise.instructions,
      }).eq("id", current.id).select("*").single();
      if (updated.error || !updated.data) throw updated.error;
      byName.set(exercise.name, updated.data as Exercise);
    }
  }

  const plan = await supabase.from("workout_plans").insert({
    user_id: userId,
    name: REEMA_PLAN_NAME,
    is_active: false,
    notes: REEMA_PLAN_NOTES,
  }).select("id").single();
  if (plan.error || !plan.data) throw plan.error;

  for (const [index, day] of REEMA_DAYS.entries()) {
    const created = await supabase.from("workout_plan_days").insert({
      plan_id: plan.data.id,
      user_id: userId,
      weekday: null,
      name: day.name,
      short_label: day.shortLabel,
      is_rest: false,
      sort_order: index,
      notes: day.notes,
      cardio_note: day.cardio,
    }).select("id").single();
    if (created.error || !created.data) throw created.error;

    const rows = day.exercises.map((item, sort) => {
      const template = REEMA_EXERCISES.find((exercise) => exercise.key === item.key);
      const lib = template ? byName.get(template.name) : undefined;
      if (!lib) throw new Error("تعذر تجهيز تمارين الخطة");
      return {
        plan_day_id: created.data.id,
        user_id: userId,
        exercise_id: lib.id,
        sort_order: sort,
        target_sets: item.sets,
        target_reps_min: item.min,
        target_reps_max: item.max,
        rest_seconds: item.rest,
        notes: item.notes ?? null,
        rep_mode: item.repMode ?? "reps",
        per_side: item.perSide ?? false,
        alternative: item.alternative ?? null,
        load_increment_min_kg: item.incrementMin ?? null,
        load_increment_max_kg: item.incrementMax ?? null,
        target_rir_min: 1,
        target_rir_max: 2,
      };
    });
    const inserted = await supabase.from("workout_plan_exercises").insert(rows);
    if (inserted.error) throw inserted.error;
  }

  await activatePlan(supabase, userId, plan.data.id);
  return plan.data.id;
}

async function activatePlan(supabase: SupabaseClient, userId: string, planId: string) {
  const cleared = await supabase.from("workout_plans").update({ is_active: false }).eq("user_id", userId).eq("is_active", true);
  if (cleared.error) throw cleared.error;
  const activated = await supabase.from("workout_plans").update({ is_active: true, archived_at: null }).eq("id", planId);
  if (activated.error) throw activated.error;
}
