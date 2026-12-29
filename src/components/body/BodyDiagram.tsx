"use client";

export const BODY_POINTS = [
  { id: "chest", label: "الصدر", field: "chest_cm", x: 120, y: 132 },
  { id: "right_arm", label: "الذراع الأيمن", field: "right_arm_cm", x: 66, y: 156 },
  { id: "left_arm", label: "الذراع الأيسر", field: "left_arm_cm", x: 174, y: 156 },
  { id: "waist", label: "الخصر", field: "waist_cm", x: 120, y: 178 },
  { id: "abdomen", label: "البطن", field: "abdomen_cm", x: 120, y: 202 },
  { id: "hips", label: "الأرداف", field: "hips_cm", x: 120, y: 224 },
  { id: "right_thigh", label: "الفخذ الأيمن", field: "right_thigh_cm", x: 112, y: 292 },
  { id: "left_thigh", label: "الفخذ الأيسر", field: "left_thigh_cm", x: 128, y: 292 },
] as const;

const FIGURE_PATH =
  "M 120 48 L 128 52 C 128 62 128 68 132 74 C 144 76 156 80 164 90 C 172 100 174 112 170 122 C 176 136 182 158 182 178 C 182 192 178 202 172 206 C 166 208 162 202 162 194 C 162 176 164 156 160 138 C 158 128 154 120 150 114 C 152 128 154 146 152 160 C 150 172 144 180 138 186 C 144 196 148 208 148 220 C 148 232 142 242 136 248 C 140 266 142 290 140 316 C 139 334 136 348 134 360 C 136 382 137 410 135 436 C 134 450 136 462 131 472 C 127 478 122 476 122 468 C 122 456 123 444 123 432 C 123 406 123 380 125 360 C 123 344 123 322 125 300 C 126 278 127 260 125 248 C 123 242 121 238 120 236 C 119 238 117 242 115 248 C 113 260 114 278 115 300 C 117 322 117 344 115 360 C 117 380 117 406 117 432 C 117 444 118 456 118 468 C 118 476 113 478 109 472 C 104 462 106 450 105 436 C 103 410 104 382 106 360 C 104 348 101 334 100 316 C 98 290 100 266 104 248 C 98 242 92 232 92 220 C 92 208 96 196 102 186 C 96 180 90 172 88 160 C 86 146 88 128 90 114 C 86 120 82 128 80 138 C 76 156 78 176 78 194 C 78 202 74 208 68 206 C 62 202 58 192 58 178 C 58 158 64 136 70 122 C 66 112 68 100 76 90 C 84 80 96 76 108 74 C 112 68 112 62 112 52 L 112 52 Z";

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
  const selected = BODY_POINTS.find((point) => point.id === active) ?? BODY_POINTS[0];
  const selectedValue = values?.[selected.field];
  const selectedDelta = deltas?.[selected.field];

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 240 500" className="h-[340px] w-auto" role="img" aria-label="مجسم قياسات الجسم">
        <ellipse cx="120" cy="32" rx="14.5" ry="18" fill="var(--teal-soft)" stroke="var(--teal)" strokeWidth="2" />
        <path d={FIGURE_PATH} fill="var(--teal-soft)" stroke="var(--teal)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {BODY_POINTS.map((point) => {
          const isActive = active === point.id;
          return (
            <g key={point.id} onClick={() => onSelect?.(point.id)} className="cursor-pointer">
              <circle
                cx={point.x}
                cy={point.y}
                r={isActive ? 7 : 5}
                fill={isActive ? "var(--lime)" : "var(--teal)"}
                stroke="white"
                strokeWidth="1.6"
              />
            </g>
          );
        })}
      </svg>

      <div className="mt-1 w-full rounded-[24px] bg-teal-soft px-4 py-3 text-center">
        <div className="text-sm font-bold text-teal-deep">{selected.label}</div>
        <div className="stat-number mt-1 text-[2rem]" dir="ltr">
          {selectedValue ?? "—"}
          <span className="ms-1 text-sm font-bold text-muted">{selectedValue && selectedValue !== "—" ? unit : ""}</span>
        </div>
        {selectedDelta ? (
          <div className="mt-1 text-xs font-semibold text-muted">
            <span dir="ltr">{selectedDelta} {unit}</span> عن القياس السابق
          </div>
        ) : null}
      </div>

      <div className="mt-3 w-full space-y-1.5">
        {BODY_POINTS.map((point) => {
          const isActive = active === point.id;
          const value = values?.[point.field];
          const change = deltas?.[point.field];
          return (
            <button
              key={point.id}
              type="button"
              aria-label={point.label}
              onClick={() => onSelect?.(point.id)}
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-sm ${
                isActive ? "bg-lime text-[#1e2a32]" : "bg-card text-ink"
              }`}
            >
              <span className="font-bold">{point.label}</span>
              <span className="flex items-center gap-2">
                <span className="font-extrabold" dir="ltr">{value ?? "—"}{value && value !== "—" ? ` ${unit}` : ""}</span>
                {change ? <span className={`text-xs ${isActive ? "text-[#1e2a32]" : "text-muted"}`} dir="ltr">{change}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
