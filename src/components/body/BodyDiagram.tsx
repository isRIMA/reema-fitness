"use client";

export const BODY_POINTS = [
  { id: "chest", label: "الصدر", field: "chest_cm", color: "#f3964c" },
  { id: "waist", label: "الخصر", field: "waist_cm", color: "#5e95e9" },
  { id: "abdomen", label: "البطن", field: "abdomen_cm", color: "#2bb3c0" },
  { id: "hips", label: "الأرداف", field: "hips_cm", color: "#eab73c" },
  { id: "right_arm", label: "الذراع الأيمن", field: "right_arm_cm", color: "#e1725d" },
  { id: "left_arm", label: "الذراع الأيسر", field: "left_arm_cm", color: "#67c276" },
  { id: "right_thigh", label: "الفخذ الأيمن", field: "right_thigh_cm", color: "#b788fb" },
  { id: "left_thigh", label: "الفخذ الأيسر", field: "left_thigh_cm", color: "#e583b3" },
] as const;

export function BodyDiagram({
  active,
  onSelect,
  values,
  deltas,
  unit,
}: {
  active?: string;
  onSelect?: (id: string) => void;
  values?: Partial<Record<string, string>>;
  deltas?: Partial<Record<string, string>>;
  unit: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-[280px] w-[168px] shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/body/figure.png" alt="مجسم قياسات الجسم" className="h-full w-full object-contain" />
        <svg viewBox="0 0 1023 1537" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <ellipse
            cx="512"
            cy="690"
            rx="118"
            ry="28"
            fill="none"
            stroke="#2bb3c0"
            strokeWidth={active === "abdomen" ? 10 : 6}
            opacity="0.7"
          />
        </svg>
      </div>

      <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-1 gap-y-2">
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
