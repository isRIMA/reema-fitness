"use client";

import { useEffect, useRef } from "react";

const TICK = 12;

export function RulerPicker({
  value,
  min,
  max,
  step = 0.1,
  unit,
  label,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  label: string;
  onChange: (next: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const ticks = Math.round((max - min) / step);
  const dragging = useRef(false);

  useEffect(() => {
    const node = scroller.current;
    if (!node || dragging.current) return;
    const index = Math.round((value - min) / step);
    node.scrollLeft = index * TICK;
  }, [value, min, step]);

  function snapFromScroll() {
    const node = scroller.current;
    if (!node) return;
    const index = Math.max(0, Math.min(ticks, Math.round(node.scrollLeft / TICK)));
    const next = Math.round((min + index * step) * 10) / 10;
    if (next !== value) {
      onChange(next);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(8);
    }
    node.scrollLeft = index * TICK;
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-bg px-4 pb-8 pt-10">
      <div className="text-center text-sm font-bold text-muted">{label}</div>
      <div className="mt-8 text-center text-6xl font-extrabold text-teal" dir="ltr">
        {value.toFixed(1)} <span className="text-2xl">{unit}</span>
      </div>
      <div className="relative mt-10">
        <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-teal" />
        <div
          ref={scroller}
          role="slider"
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          tabIndex={0}
          className="ruler-scroll flex h-28 items-end overflow-x-auto"
          onPointerDown={() => {
            dragging.current = true;
          }}
          onPointerUp={() => {
            dragging.current = false;
            snapFromScroll();
          }}
          onScroll={() => {
            if (!dragging.current) return;
            const node = scroller.current;
            if (!node) return;
            const index = Math.max(0, Math.min(ticks, Math.round(node.scrollLeft / TICK)));
            const next = Math.round((min + index * step) * 10) / 10;
            if (next !== value) onChange(next);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
              event.preventDefault();
              onChange(Math.max(min, Math.round((value - step) * 10) / 10));
            }
            if (event.key === "ArrowRight" || event.key === "ArrowUp") {
              event.preventDefault();
              onChange(Math.min(max, Math.round((value + step) * 10) / 10));
            }
          }}
        >
          <div className="shrink-0" style={{ width: "50%" }} />
          {Array.from({ length: ticks + 1 }, (_, index) => {
            const tickValue = Math.round((min + index * step) * 10) / 10;
            const major = Math.abs(tickValue - Math.round(tickValue)) < 0.001;
            return (
              <div key={index} className="flex shrink-0 flex-col items-center justify-end" style={{ width: TICK }}>
                {major ? <span className="mb-1 text-[10px] font-bold text-muted">{Math.round(tickValue)}</span> : null}
                <span className={`w-px bg-ink/40 ${major ? "h-10" : "h-5"}`} />
              </div>
            );
          })}
          <div className="shrink-0" style={{ width: "50%" }} />
        </div>
      </div>
      <label className="sr-only">
        {label}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </label>
    </div>
  );
}
