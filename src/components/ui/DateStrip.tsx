"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronRight } from "lucide-react";
import { addDaysISO, eachDate, formatArabicDate, parseISODate, todayISO } from "@/lib/format";

const DAY_WIDTH = 44;
const PILL_WIDTH = 168;
const WINDOW = 28;

export function DateStrip({
  value,
  onChange,
  title,
  onBack,
}: {
  value: string;
  onChange: (next: string) => void;
  title: string;
  onBack?: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const monthInput = useRef<HTMLInputElement>(null);
  const [anchor, setAnchor] = useState(value);
  const today = todayISO();
  const windowCenter = anchor || value;

  const dates = useMemo(() => {
    const start = [addDaysISO(today, -365), value].sort()[0];
    const end = [addDaysISO(today, 365), value].sort()[1];
    return eachDate(start, end);
  }, [today, value]);

  const selectedIndex = Math.max(0, dates.indexOf(value));
  const anchorIndex = Math.max(0, dates.indexOf(windowCenter));
  const from = Math.max(0, Math.min(selectedIndex, anchorIndex) - WINDOW);
  const to = Math.min(dates.length, Math.max(selectedIndex, anchorIndex) + WINDOW + 1);
  const ignoreScroll = useRef(false);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    ignoreScroll.current = true;
    const selected = node.querySelector<HTMLElement>("[data-selected='true']");
    selected?.scrollIntoView({ inline: "center", block: "nearest" });
    const timer = window.setTimeout(() => {
      ignoreScroll.current = false;
    }, 250);
    return () => window.clearTimeout(timer);
  }, [value]);

  function onScroll() {
    if (ignoreScroll.current) return;
    const node = scroller.current;
    if (!node) return;
    const buttons = [...node.querySelectorAll<HTMLElement>("button")];
    const center = node.getBoundingClientRect().left + node.clientWidth / 2;
    let closest = buttons[0];
    let best = Number.POSITIVE_INFINITY;
    for (const button of buttons) {
      const box = button.getBoundingClientRect();
      const distance = Math.abs(box.left + box.width / 2 - center);
      if (distance < best) {
        best = distance;
        closest = button;
      }
    }
    const next = closest?.dataset.date;
    if (next && next !== anchor) setAnchor(next);
  }

  const lead = from * DAY_WIDTH;
  const trail = Math.max(0, dates.length - to) * DAY_WIDTH;

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-3">
        {onBack ? (
          <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-ink" onClick={onBack} aria-label="رجوع">
            <ChevronRight size={20} />
          </button>
        ) : (
          <span className="h-10 w-10" />
        )}
        <h1 className="flex-1 text-center text-lg font-extrabold">{title}</h1>
        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-teal text-white"
          onClick={() => {
            setAnchor(today);
            onChange(today);
          }}
          aria-label="العودة إلى اليوم"
        >
          <CalendarDays size={18} />
        </button>
      </div>
      <div ref={scroller} className="date-strip" dir="rtl" onScroll={onScroll}>
        <span aria-hidden className="shrink-0" style={{ width: trail }} />
        {dates.slice(from, to).map((date) => {
          const selected = date === value;
          const distance = Math.abs(parseISODate(date).getTime() - parseISODate(value).getTime()) / 86400000;
          if (selected) {
            return (
              <button
                key={date}
                type="button"
                data-selected="true"
                data-date={date}
                className="date-pill"
                style={{ minWidth: PILL_WIDTH }}
                onClick={() => {
                  setAnchor(date);
                  if (monthInput.current?.showPicker) monthInput.current.showPicker();
                  else monthInput.current?.click();
                }}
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
              data-date={date}
              data-near={distance <= 2 ? "true" : "false"}
              onClick={() => {
                setAnchor(date);
                onChange(date);
              }}
            >
              {parseISODate(date).getDate()}
            </button>
          );
        })}
        <span aria-hidden className="shrink-0" style={{ width: lead }} />
      </div>
      <input
        ref={monthInput}
        className="sr-only"
        type="date"
        value={value}
        min={dates[0]}
        max={dates.at(-1)}
        onChange={(event) => {
          if (event.target.value) {
            setAnchor(event.target.value);
            onChange(event.target.value);
          }
        }}
        aria-label="اختيار تاريخ"
      />
      <p className="sr-only">اليوم المحدد {selectedIndex + 1}</p>
    </section>
  );
}
