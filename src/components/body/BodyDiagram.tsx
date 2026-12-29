"use client";

export const BODY_POINTS = [
  { id: "chest", label: "الصدر", field: "chest_cm", color: "#f08a4b", ring: { cx: 80, cy: 86, rx: 30, ry: 8 } },
  { id: "waist", label: "الخصر", field: "waist_cm", color: "#5b8def", ring: { cx: 80, cy: 108, rx: 25, ry: 7 } },
  { id: "abdomen", label: "البطن", field: "abdomen_cm", color: "#3ec6c0", ring: { cx: 80, cy: 126, rx: 27, ry: 7 } },
  { id: "hips", label: "الأرداف", field: "hips_cm", color: "#e9a23b", ring: { cx: 80, cy: 146, rx: 32, ry: 8 } },
  { id: "right_arm", label: "الذراع الأيمن", field: "right_arm_cm", color: "#e07a5f", ring: { cx: 40, cy: 70, rx: 9, ry: 12 } },
  { id: "left_arm", label: "الذراع الأيسر", field: "left_arm_cm", color: "#7bc67e", ring: { cx: 120, cy: 70, rx: 9, ry: 12 } },
  { id: "right_thigh", label: "الفخذ الأيمن", field: "right_thigh_cm", color: "#a78bfa", ring: { cx: 68, cy: 178, rx: 13, ry: 7 } },
  { id: "left_thigh", label: "الفخذ الأيسر", field: "left_thigh_cm", color: "#f472b6", ring: { cx: 92, cy: 178, rx: 13, ry: 7 } },
] as const;

export function BodyDiagram({
  active,
  onSelect,
  values,
  deltas,
  unit,
  weight,
  weightUnit,
  weightDelta,
}: {
  active?: string;
  onSelect?: (id: string) => void;
  values?: Partial<Record<string, string>>;
  deltas?: Partial<Record<string, string>>;
  unit: string;
  weight?: string;
  weightUnit: string;
  weightDelta?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 160 250" className="h-[280px] w-[168px] shrink-0" role="img" aria-label="مجسم قياسات الجسم">
        <circle cx="80" cy="30" r="17" fill="var(--figure)" />
        <rect x="16" y="60" width="128" height="20" rx="10" fill="var(--figure)" />
        <rect x="54" y="56" width="52" height="100" rx="24" fill="var(--figure)" />
        <rect x="57" y="148" width="21" height="88" rx="10" fill="var(--figure)" />
        <rect x="82" y="148" width="21" height="88" rx="10" fill="var(--figure)" />
        {BODY_POINTS.map((point) => {
          const selected = active === point.id;
          return (
            <ellipse
              key={point.id}
              cx={point.ring.cx}
              cy={point.ring.cy}
              rx={point.ring.rx}
              ry={point.ring.ry}
              fill="none"
              stroke={point.color}
              strokeWidth={selected ? 3.2 : 2.2}
              className="cursor-pointer"
              onClick={() => onSelect?.(point.id)}
            />
          );
        })}
      </svg>

      <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-1 gap-y-2">
        <GridItem
          label="الوزن"
          value={weight ?? "—"}
          unit={weightUnit}
          delta={weightDelta}
          color="#22a6c4"
          active={active === "weight"}
          onClick={() => onSelect?.("weight")}
        />
        {BODY_POINTS.map((point) => (
          <GridItem
            key={point.id}
            label={point.label}
            value={values?.[point.field] ?? "—"}
            unit={unit}
            delta={deltas?.[point.field]}
            color={point.color}
            active={active === point.id}
            onClick={() => onSelect?.(point.id)}
          />
        ))}
      </div>
    </div>
  );
}

function GridItem({
  label,
  value,
  unit,
  delta,
  color,
  active,
  onClick,
}: {
  label: string;
  value: string;
  unit: string;
  delta?: string;
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`rounded-2xl px-1 py-1 text-right ${active ? "bg-lime/30" : ""}`}
    >
      <div className="flex items-center justify-end gap-1.5 text-[12px] leading-tight text-muted">
        <span className="whitespace-nowrap">{label}</span>
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      </div>
      <div className="mt-0.5 text-[1.35rem] font-extrabold leading-none" dir="ltr">
        {value}
        {value !== "—" ? <span className="ms-1 text-xs font-bold text-muted">{unit}</span> : null}
      </div>
      {delta ? <div className="mt-1 text-[11px] font-semibold text-muted" dir="ltr">{delta}</div> : null}
    </button>
  );
}
