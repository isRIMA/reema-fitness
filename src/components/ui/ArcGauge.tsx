"use client";

function semiPath(radius: number) {
  return `M ${110 - radius} 112 A ${radius} ${radius} 0 0 1 ${110 + radius} 112`;
}

export function ArcGauge({
  value,
  label,
  sub,
}: {
  value: number;
  label: string;
  sub?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const radius = 78;
  const length = Math.PI * radius;

  return (
    <div className="relative mx-auto w-[240px]">
      <svg viewBox="0 0 220 130" className="w-full">
        <path d={semiPath(radius)} fill="none" stroke="#e6ecee" strokeWidth="16" strokeLinecap="round" />
        <path
          d={semiPath(radius)}
          fill="none"
          stroke="var(--lime)"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * length} ${length}`}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-1 text-center">
        <div className="stat-number text-teal">{label}</div>
        {sub ? <div className="mt-1 text-xs text-muted">{sub}</div> : null}
      </div>
    </div>
  );
}

export function MultiArcGauge({
  rings,
}: {
  rings: { value: number; color: string }[];
}) {
  return (
    <svg viewBox="0 0 220 130" className="mx-auto block w-full max-w-[280px]">
      {rings.map((ring, index) => {
        const radius = 92 - index * 20;
        const length = Math.PI * radius;
        const pct = Math.max(0, Math.min(100, ring.value));
        return (
          <g key={`${ring.color}-${index}`}>
            <path d={semiPath(radius)} fill="none" stroke="#e6ecee" strokeWidth="12" strokeLinecap="round" />
            <path
              d={semiPath(radius)}
              fill="none"
              stroke={ring.color}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${(pct / 100) * length} ${length}`}
            />
          </g>
        );
      })}
    </svg>
  );
}
