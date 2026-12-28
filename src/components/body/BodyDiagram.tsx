"use client";

const POINTS = [
  { id: "chest", label: "الصدر", x: 110, y: 78 },
  { id: "right_arm", label: "الذراع الأيمن", x: 48, y: 108 },
  { id: "left_arm", label: "الذراع الأيسر", x: 172, y: 108 },
  { id: "waist", label: "الخصر", x: 110, y: 128 },
  { id: "abdomen", label: "البطن", x: 110, y: 152 },
  { id: "hips", label: "الأرداف", x: 110, y: 176 },
  { id: "right_thigh", label: "الفخذ الأيمن", x: 88, y: 214 },
  { id: "left_thigh", label: "الفخذ الأيسر", x: 132, y: 214 },
];

export function BodyDiagram({
  active,
  onSelect,
}: {
  active?: string;
  onSelect?: (id: string) => void;
}) {
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 220 320" className="h-80 w-full max-w-xs" role="img" aria-label="مخطط قياسات الجسم">
        <circle cx="110" cy="36" r="18" fill="var(--teal-soft)" stroke="var(--teal)" strokeWidth="2" />
        <path
          d="M78 62 C78 54, 142 54, 142 62 L150 150 C150 168, 70 168, 70 150 Z"
          fill="var(--teal-soft)"
          stroke="var(--teal)"
          strokeWidth="2"
        />
        <path d="M78 70 L42 130" stroke="var(--teal)" strokeWidth="8" strokeLinecap="round" />
        <path d="M142 70 L178 130" stroke="var(--teal)" strokeWidth="8" strokeLinecap="round" />
        <path d="M92 168 L84 290" stroke="var(--teal)" strokeWidth="10" strokeLinecap="round" />
        <path d="M128 168 L136 290" stroke="var(--teal)" strokeWidth="10" strokeLinecap="round" />
        {POINTS.map((point) => (
          <g key={point.id} onClick={() => onSelect?.(point.id)} className="cursor-pointer">
            <circle
              cx={point.x}
              cy={point.y}
              r={active === point.id ? 7 : 5}
              fill={active === point.id ? "var(--lime-deep)" : "var(--teal)"}
            />
          </g>
        ))}
      </svg>
      <div className="mt-2 grid w-full grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        {POINTS.map((point) => (
          <button
            key={point.id}
            type="button"
            onClick={() => onSelect?.(point.id)}
            className={`rounded-full px-2 py-1 ${active === point.id ? "bg-lime text-[#1c2a10]" : "bg-teal-soft text-teal-deep"}`}
          >
            {point.label}
          </button>
        ))}
      </div>
    </div>
  );
}
