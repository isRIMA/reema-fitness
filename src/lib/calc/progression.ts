export type LoggedSet = {
  reps: number | null;
  weight_kg: number | null;
  is_done: boolean;
  good_form: boolean | null;
  rpe: number | null;
  rir?: number | null;
};

export type ProgressionTarget = {
  sets: number;
  repsMin: number;
  repsMax: number;
  repMode?: "reps" | "seconds";
  incrementMinKg?: number | null;
  incrementMaxKg?: number | null;
};

export type ProgressionSuggestion = {
  action: "increase_weight" | "increase_reps" | "hold" | "log_more";
  message: string;
};

export function epley1Rm(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function setVolume(weightKg: number | null, reps: number | null): number {
  if (weightKg == null || reps == null) return 0;
  return weightKg * reps;
}

export function suggestProgression(
  sets: LoggedSet[],
  target: ProgressionTarget,
): ProgressionSuggestion {
  const unit = target.repMode === "seconds" ? "ثانية" : "تكرار";
  const done = sets.filter((set) => set.is_done && set.reps != null);
  if (done.length === 0) {
    if (target.repMode === "seconds") {
      return { action: "log_more", message: `سجّل الثواني أولاً. الهدف ${target.repsMin}–${target.repsMax} ثانية مع شد البطن والأرداف.` };
    }
    return {
      action: "log_more",
      message: `ابدئي بوزن يسمح بـ ${target.repsMin}–${Math.min(target.repsMax, target.repsMin + 1)} ${unit}، وأنهي المجموعة ويتبقى معك 1–2 تكرار.`,
    };
  }

  const completedEnough = done.length >= target.sets;
  const allHitMax = completedEnough && done.every((set) => (set.reps ?? 0) >= target.repsMax);
  const formOk = done.every((set) => set.good_form !== false);
  const effortOk = done.every((set) => {
    if (set.rir != null) return set.rir >= 1;
    return set.rpe == null || set.rpe <= 8.5;
  });
  const increment = formatIncrement(target.incrementMinKg, target.incrementMaxKg);

  if (target.repMode === "seconds") {
    if (allHitMax && formOk) {
      return {
        action: "increase_reps",
        message: `أكملت ${target.repsMax} ثانية في كل المجموعات. في المرة القادمة يمكن إطالة الثبات قليلاً مع الحفاظ على شكل الظهر.`,
      };
    }
    return {
      action: "hold",
      message: `حافظي على الثبات حتى تصلي إلى ${target.repsMax} ثانية في كل المجموعات، من دون تقوّس الظهر.`,
    };
  }

  if (allHitMax && formOk && effortOk) {
    return {
      action: "increase_weight",
      message: increment
        ? `أكملت ${target.repsMax} تكراراً في كل المجموعات بأداء مناسب. زيدي الوزن ${increment} وارجعي إلى ${target.repsMin} تكرارات.`
        : `أكملت ${target.repsMax} تكراراً في كل المجموعات بأداء مناسب. يمكن زيادة الوزن في المرة القادمة.`,
    };
  }

  if (allHitMax && (!formOk || !effortOk)) {
    return {
      action: "hold",
      message: "وصلت للتكرارات المستهدفة، لكن الأداء أو مستوى الجهد لا يسمح بزيادة الوزن الآن. أعد نفس الوزن.",
    };
  }

  const allHitMin = done.every((set) => (set.reps ?? 0) >= target.repsMin);
  if (allHitMin && !allHitMax) {
    return {
      action: "increase_reps",
      message: `حافظ على الوزن وحاول الاقتراب من ${target.repsMax} تكراراً، مع إبقاء 1–2 تكرار في الاحتياط. لا تزد الوزن قبل إكمال كل التكرارات المستهدفة.`,
    };
  }

  return {
    action: "hold",
    message: `لا تزد الوزن الآن. الهدف أن تصل إلى ${target.repsMin}–${target.repsMax} تكراراً في كل المجموعات أولاً.`,
  };
}

function formatIncrement(min?: number | null, max?: number | null): string | null {
  if (min == null && max == null) return null;
  if (min != null && max != null && min !== max) return `${min}–${max} كجم`;
  return `${min ?? max} كجم`;
}

export function comparePerformance(
  previous: { weight: number | null; reps: number | null },
  current: { weight: number | null; reps: number | null },
): string {
  if (previous.weight == null || previous.reps == null || current.weight == null || current.reps == null) {
    return "لا توجد مقارنة كافية بعد.";
  }
  if (current.weight > previous.weight) {
    return `الوزن ارتفع من ${previous.weight} إلى ${current.weight}.`;
  }
  if (current.weight === previous.weight && current.reps > previous.reps) {
    return `نفس الوزن ${current.weight} مع تكرارات أكثر: ${previous.reps} ثم ${current.reps}.`;
  }
  if (current.weight === previous.weight && current.reps === previous.reps) {
    return "الأداء مطابق للمرة السابقة.";
  }
  if (current.reps < previous.reps || current.weight < previous.weight) {
    return "الأداء أقل من المرة السابقة. راجع النوم والتغذية والراحة.";
  }
  return "هناك تغيير في الأداء مقارنة بالمرة السابقة.";
}
