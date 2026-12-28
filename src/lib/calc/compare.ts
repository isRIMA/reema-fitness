export type Delta = {
  absolute: number;
  percent: number | null;
};

export function delta(current: number | null | undefined, previous: number | null | undefined): Delta | null {
  if (current == null || previous == null) return null;
  const absolute = Math.round((Number(current) - Number(previous)) * 100) / 100;
  const percent =
    Number(previous) === 0 ? null : Math.round((absolute / Number(previous)) * 1000) / 10;
  return { absolute, percent };
}

export function formatDelta(value: Delta | null, unit = ""): string {
  if (!value) return "—";
  const sign = value.absolute > 0 ? "+" : "";
  const pct = value.percent == null ? "" : ` (${sign}${value.percent}%)`;
  return `${sign}${value.absolute}${unit ? ` ${unit}` : ""}${pct}`;
}

export type InbodySnapshot = {
  weight_kg: number | null;
  smm_kg: number | null;
  body_fat_mass_kg: number | null;
  pbf: number | null;
};

export function analyzeBodyComposition(current: InbodySnapshot, previous: InbodySnapshot | null): string {
  if (!previous) return "هذا أول تقرير. سجّل تقريراً لاحقاً للمقارنة بين العضل والدهون بشكل منفصل.";

  const weight = delta(current.weight_kg, previous.weight_kg);
  const muscle = delta(current.smm_kg, previous.smm_kg);
  const fat = delta(current.body_fat_mass_kg, previous.body_fat_mass_kg);

  if (!muscle && !fat) {
    return "لا تتوفر قياسات عضل ودهون كافية للمقارنة. لا تعتمد على الوزن وحده.";
  }

  const muscleUp = (muscle?.absolute ?? 0) > 0.15;
  const muscleDown = (muscle?.absolute ?? 0) < -0.15;
  const fatUp = (fat?.absolute ?? 0) > 0.15;
  const fatDown = (fat?.absolute ?? 0) < -0.15;
  const weightUp = (weight?.absolute ?? 0) > 0.2;
  const weightDown = (weight?.absolute ?? 0) < -0.2;

  if (muscleUp && fatDown) {
    return "التكوين تحسّن: الكتلة العضلية ارتفعت وكتلة الدهون انخفضت، حتى لو تغيّر الوزن قليلاً.";
  }
  if (weightUp && fatUp && !muscleUp) {
    return "زيادة الوزن جاءت أساساً من الدهون. العضل لم يرتفع بما يكفي لاعتبار الزيادة مكسباً عضلياً.";
  }
  if (weightUp && muscleUp && !fatUp) {
    return "زيادة الوزن مرتبطة بارتفاع الكتلة العضلية، والدهون لم ترتفع بشكل واضح.";
  }
  if (weightDown && fatDown && !muscleDown) {
    return "نزول الوزن صاحبه انخفاض في الدهون مع الحفاظ على العضل.";
  }
  if (weightDown && muscleDown && !fatDown) {
    return "نزول الوزن صاحبه انخفاض في العضل. راقب البروتين والتمارين.";
  }
  if (muscleUp && fatUp) {
    return "العضل والدهون ارتفعا معاً. قيّم كل مؤشر على حدة ولا تفسّر الوزن وحده.";
  }
  return "قارن العضل والدهون كلٌ على حدة. تغيّر الوزن لا يعني بالضرورة تغيّر الدهون.";
}
