"use client";

export const BODY_POINTS = [
  { id: "chest", label: "الصدر", field: "chest_cm", x: 50, y: 29, labelX: 80, labelY: 22 },
  { id: "right_arm", label: "الذراع الأيمن", field: "right_arm_cm", x: 27.5, y: 34, labelX: 11, labelY: 32 },
  { id: "left_arm", label: "الذراع الأيسر", field: "left_arm_cm", x: 72.5, y: 34, labelX: 89, labelY: 31 },
  { id: "waist", label: "الخصر", field: "waist_cm", x: 50, y: 37, labelX: 16, labelY: 38 },
  { id: "abdomen", label: "البطن", field: "abdomen_cm", x: 50, y: 44, labelX: 16, labelY: 49 },
  { id: "hips", label: "الأرداف", field: "hips_cm", x: 50, y: 51, labelX: 82, labelY: 52 },
  { id: "right_thigh", label: "الفخذ الأيمن", field: "right_thigh_cm", x: 43.5, y: 64, labelX: 14, labelY: 66 },
  { id: "left_thigh", label: "الفخذ الأيسر", field: "left_thigh_cm", x: 56.5, y: 64, labelX: 86, labelY: 66 },
] as const;

export type BodyPointId = (typeof BODY_POINTS)[number]["id"];

export function BodyDiagram({
  active,
  onSelect,
  values,
  deltas,
}: {
  active?: string;
  onSelect?: (id: string) => void;
  values?: Partial<Record<string, string>>;
  deltas?: Partial<Record<string, string>>;
}) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative mx-auto aspect-[220/420] w-full max-w-[230px]">
        <svg viewBox="0 0 220 420" className="h-full w-full" role="img" aria-label="مجسم قياسات الجسم">
          <ellipse cx="110" cy="42" rx="22" ry="26" fill="var(--teal-soft)" stroke="var(--teal)" strokeWidth="2.2" />
          <path
            d="M100 66 C100 74, 99 80, 96 84 L124 84 C121 80, 120 74, 120 66"
            fill="var(--teal-soft)"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M78 90
               C70 94, 62 104, 60 118
               C58 132, 66 142, 74 148
               C66 156, 60 168, 64 182
               C68 198, 84 210, 110 214
               C136 210, 152 198, 156 182
               C160 168, 154 156, 146 148
               C154 142, 162 132, 160 118
               C158 104, 150 94, 142 90
               C132 84, 88 84, 78 90 Z"
            fill="var(--teal-soft)"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M74 96 C62 104, 50 128, 46 156 C44 168, 50 176, 58 174 C62 160, 68 132, 78 112"
            fill="var(--teal-soft)"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M146 96 C158 104, 170 128, 174 156 C176 168, 170 176, 162 174 C158 160, 152 132, 142 112"
            fill="var(--teal-soft)"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M78 208 C74 230, 72 268, 74 312 C75 328, 84 334, 92 328 C94 300, 96 250, 100 214"
            fill="var(--teal-soft)"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M142 208 C146 230, 148 268, 146 312 C145 328, 136 334, 128 328 C126 300, 124 250, 120 214"
            fill="var(--teal-soft)"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M96 214 C98 250, 98 300, 96 336" fill="none" stroke="var(--teal)" strokeWidth="1.4" opacity="0.35" />
          <path d="M124 214 C122 250, 122 300, 124 336" fill="none" stroke="var(--teal)" strokeWidth="1.4" opacity="0.35" />
          {BODY_POINTS.map((point) => {
            const selected = active === point.id;
            return (
              <g key={point.id} onClick={() => onSelect?.(point.id)} className="cursor-pointer">
                <circle
                  cx={(point.x / 100) * 220}
                  cy={(point.y / 100) * 420}
                  r={selected ? 7 : 5.5}
                  fill={selected ? "var(--lime)" : "var(--teal)"}
                  stroke="white"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}
        </svg>
        {BODY_POINTS.map((point) => {
          const selected = active === point.id;
          const value = values?.[point.field];
          const change = deltas?.[point.field];
          return (
            <button
              key={`${point.id}-value`}
              type="button"
              onClick={() => onSelect?.(point.id)}
              className={`absolute z-10 max-w-[4.6rem] -translate-x-1/2 -translate-y-1/2 rounded-2xl px-1.5 py-0.5 text-center leading-tight ${
                selected ? "bg-lime text-[#1e2a32]" : "bg-white/90 text-ink shadow-sm"
              }`}
              style={{ left: `${point.labelX}%`, top: `${point.labelY}%` }}
            >
              <span className="block text-[10px] font-bold">{point.label}</span>
              <span className="block text-[11px] font-extrabold" dir="ltr">{value ?? "—"}</span>
              {change ? <span className={`block text-[10px] ${selected ? "text-[#1e2a32]" : "text-muted"}`} dir="ltr">{change}</span> : null}
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid w-full grid-cols-2 gap-2 pb-2 text-xs">
        {BODY_POINTS.map((point) => (
          <button
            key={point.id}
            type="button"
            onClick={() => onSelect?.(point.id)}
            className={`rounded-full px-2 py-2 font-bold ${active === point.id ? "bg-lime text-[#1c2a10]" : "bg-teal-soft text-teal-deep"}`}
          >
            {point.label}
          </button>
        ))}
      </div>
    </div>
  );
}
