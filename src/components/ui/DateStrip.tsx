"use client";

import { useEffect, useMemo, useRef } from "react";
import { ChevronRight } from "lucide-react";
import { addDaysISO, formatArabicDate, parseISODate } from "@/lib/format";

export function DateStrip({
  value,
  onChange,
  title,
  onBack,
  days = 15,
}: {
  value: string;
  onChange: (next: string) => void;
  title: string;
  onBack?: () => void;
  days?: number;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const items = useMemo(() => {
    const half = Math.floor(days / 2);
    return Array.from({ length: days }, (_, index) => addDaysISO(value, index - half));
  }, [value, days]);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [value]);

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-3">
        {onBack ? (
          <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-ink" onClick={onBack} aria-label="رجوع">
            <ChevronRight size={20} />
          </button>
        ) : null}
        <h1 className="flex-1 text-center text-lg font-extrabold">{title}</h1>
        {onBack ? <span className="h-10 w-10" /> : null}
      </div>
      <div ref={scroller} className="date-strip" dir="rtl">
        {items.map((date) => {
          const selected = date === value;
          const distance = Math.abs(parseISODate(date).getTime() - parseISODate(value).getTime()) / 86400000;
          if (selected) {
            return (
              <button
                key={date}
                ref={selectedRef}
                type="button"
                className="date-pill"
                onClick={() => onChange(date)}
              >
                {formatArabicDate(date).replace(/ \d{4}$/, "")}
              </button>
            );
          }
          return (
            <button
              key={date}
              type="button"
              className="date-day"
              data-near={distance <= 2 ? "true" : "false"}
              onClick={() => onChange(date)}
            >
              {parseISODate(date).getDate()}
            </button>
          );
        })}
      </div>
    </section>
  );
}
