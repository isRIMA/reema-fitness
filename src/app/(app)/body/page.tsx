"use client";

import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { BodyDiagram } from "@/components/body/BodyDiagram";
import { TrendChart } from "@/components/charts/TrendChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { currentUserId, n } from "@/lib/db";
import { addDaysISO, formatArabicDate, formatNumber, formatShortDate, todayISO } from "@/lib/format";
import { delta, formatDelta } from "@/lib/calc/compare";
import { cmToDisplay, displayToCm, displayToKg, kgToDisplay, lengthUnitLabel, weightUnitLabel } from "@/lib/units";
import { BODY_FIELDS, type BodyLog } from "@/lib/types";

const FIGURE_FIELDS = BODY_FIELDS.filter((field) => field.key !== "weight_kg");

function BodyInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const [logs, setLogs] = useState<BodyLog[]>([]);
  const [open, setOpen] = useState(Boolean(params.get("date")));
  const [editing, setEditing] = useState<BodyLog | null>(null);
  const [metric, setMetric] = useState<(typeof BODY_FIELDS)[number]["key"]>("weight_kg");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [spot, setSpot] = useState("chest");
  const [entryId, setEntryId] = useState("");
  const touchX = useRef<number | null>(null);

  async function load(preferId?: string) {
    const supabase = createClient();
    const { data, error } = await supabase.from("body_logs").select("*").order("logged_on", { ascending: false }).order("created_at", { ascending: false });
    if (error) {
      toast(error.message || "تعذر التحميل", "err");
      return;
    }
    const nextLogs = (data ?? []) as BodyLog[];
    setLogs(nextLogs);
    setEntryId((current) => {
      if (preferId && nextLogs.some((log) => log.id === preferId)) return preferId;
      if (current && nextLogs.some((log) => log.id === current)) return current;
      return nextLogs[0]?.id ?? "";
    });
    if (!a && nextLogs[0]) setA(nextLogs[0].id);
    if (!b && nextLogs[1]) setB(nextLogs[1].id);
  }

  useEffect(() => {
    if (!profile) return;
    let active = true;
    async function loadBody() {
      await load();
      if (!active) return;
    }
    void loadBody();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const series = useMemo(() => {
    return logs
      .slice()
      .reverse()
      .filter((log) => log[metric] != null)
      .map((log) => ({
        date: formatShortDate(log.logged_on),
        value: displayValue(log[metric], metric, profile?.weight_unit ?? "kg", profile?.length_unit ?? "cm"),
      }));
  }, [logs, metric, profile]);

  const left = logs.find((log) => log.id === a);
  const right = logs.find((log) => log.id === b);
  const entryIndex = Math.max(0, logs.findIndex((log) => log.id === entryId));
  const entry = logs[entryIndex] ?? null;
  const older = logs[entryIndex + 1] ?? null;
  const newer = entryIndex > 0 ? logs[entryIndex - 1] : null;

  function showOlder() {
    if (older) setEntryId(older.id);
  }

  function showNewer() {
    if (newer) setEntryId(newer.id);
  }

  async function remove(id: string) {
    if (!confirm("حذف هذا التسجيل؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("body_logs").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else {
      toast("تم الحذف");
      void load();
    }
  }

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;
  const wUnit = weightUnitLabel(profile.weight_unit);
  const lUnit = lengthUnitLabel(profile.length_unit);

  const figureValues: Record<string, string> = {};
  const figureDeltas: Record<string, string> = {};
  if (entry) {
    for (const field of FIGURE_FIELDS) {
      const current = displayValue(entry[field.key], field.key, profile.weight_unit, profile.length_unit);
      figureValues[field.key] = current == null ? "—" : `${formatNumber(current, 1)}`;
      if (older) {
        const previous = displayValue(older[field.key], field.key, profile.weight_unit, profile.length_unit);
        const change = delta(current, previous);
        if (change) figureDeltas[field.key] = `${change.absolute > 0 ? "+" : ""}${change.absolute}`;
      }
    }
  }

  const weightShown = entry ? displayValue(entry.weight_kg, "weight_kg", profile.weight_unit, profile.length_unit) : null;
  const weightChange = entry && older
    ? delta(
        displayValue(entry.weight_kg, "weight_kg", profile.weight_unit, profile.length_unit),
        displayValue(older.weight_kg, "weight_kg", profile.weight_unit, profile.length_unit),
      )
    : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">قياسات الجسم</h1>
          <p className="text-sm text-muted">تُحفظ القيم بالمترية وتُعرض حسب وحدتك.</p>
        </div>
        <button
          type="button"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal text-white shadow-sm"
          aria-label="تسجيل قياس"
          onClick={() => { setEditing(null); setOpen(true); }}
        >
          <Plus size={24} />
        </button>
      </div>

      <section
        className="card p-3"
        onTouchStart={(event) => {
          touchX.current = event.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = touchX.current;
          const end = event.changedTouches[0]?.clientX;
          touchX.current = null;
          if (start == null || end == null) return;
          const dx = end - start;
          if (Math.abs(dx) < 40) return;
          if (dx > 0) showOlder();
          else showNewer();
        }}
      >
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-soft text-teal-deep disabled:opacity-35"
            aria-label="القياس الأقدم"
            disabled={!older}
            onClick={showOlder}
          >
            <ChevronRight size={22} />
          </button>
          <div className="text-center">
            <div className="text-xs text-muted">{entry ? formatArabicDate(entry.logged_on) : "لا يوجد قياس بعد"}</div>
            <div className="text-sm font-bold">
              الوزن {weightShown == null ? "—" : `${formatNumber(weightShown, 1)} ${wUnit}`}
              {weightChange ? (
                <span className="mt-0.5 block text-xs font-semibold text-muted">
                  <span dir="ltr">{weightChange.absolute > 0 ? "+" : ""}{weightChange.absolute} {wUnit}</span>
                  {" "}عن القياس السابق
                </span>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-soft text-teal-deep disabled:opacity-35"
            aria-label="القياس الأحدث"
            disabled={!newer}
            onClick={showNewer}
          >
            <ChevronLeft size={22} />
          </button>
        </div>
        {entry ? (
          <BodyDiagram
            active={spot}
            values={figureValues}
            deltas={figureDeltas}
            unit={lUnit}
            onSelect={(id) => {
              setSpot(id);
              const field = BODY_FIELDS.find((item) => item.key.includes(id) || (id === "chest" && item.key === "chest_cm"));
              if (field) setMetric(field.key);
            }}
          />
        ) : (
          <EmptyState title="لا توجد قياسات محفوظة" hint="أضيفي أول قياس من زر الإضافة." />
        )}
        {entry?.notes ? <p className="mt-2 px-2 text-center text-sm text-muted">{entry.notes}</p> : null}
      </section>

      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-bold">تطور القياس</h2>
          <select className="field w-auto" value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}>
            {BODY_FIELDS.map((field) => <option key={field.key} value={field.key}>{field.label}</option>)}
          </select>
        </div>
        {series.length ? <TrendChart data={series} xKey="date" yKey="value" /> : <EmptyState title="لا توجد قياسات لهذا المؤشر" />}
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <PeriodSummary title="آخر شهر" logs={logs} from={addDaysISO(todayISO(), -30)} weightUnit={profile.weight_unit} lengthUnit={profile.length_unit} />
        <PeriodSummary title="آخر 3 أشهر" logs={logs} from={addDaysISO(todayISO(), -90)} weightUnit={profile.weight_unit} lengthUnit={profile.length_unit} />
        <PeriodSummary title="آخر 6 أشهر" logs={logs} from={addDaysISO(todayISO(), -180)} weightUnit={profile.weight_unit} lengthUnit={profile.length_unit} />
      </section>

      <section className="card p-4">
        <h2 className="font-bold">مقارنة تاريخين</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <select className="field" value={a} onChange={(e) => setA(e.target.value)}>
            <option value="">اختر التاريخ الأول</option>
            {logs.map((log) => <option key={log.id} value={log.id}>{formatArabicDate(log.logged_on, false)}</option>)}
          </select>
          <select className="field" value={b} onChange={(e) => setB(e.target.value)}>
            <option value="">اختر التاريخ الثاني</option>
            {logs.map((log) => <option key={log.id} value={log.id}>{formatArabicDate(log.logged_on, false)}</option>)}
          </select>
        </div>
        {left && right ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted">
                  <th className="py-2 text-right">القياس</th>
                  <th>{formatArabicDate(left.logged_on, false)}</th>
                  <th>{formatArabicDate(right.logged_on, false)}</th>
                  <th>الفرق</th>
                </tr>
              </thead>
              <tbody>
                {BODY_FIELDS.map((field) => {
                  const unit = field.kind === "weight" ? wUnit : lUnit;
                  const leftVal = displayValue(left[field.key], field.key, profile.weight_unit, profile.length_unit);
                  const rightVal = displayValue(right[field.key], field.key, profile.weight_unit, profile.length_unit);
                  return (
                    <tr key={field.key} className="border-t border-line">
                      <td className="py-2">{field.label}</td>
                      <td className="text-center">{leftVal == null ? "—" : formatNumber(leftVal, 1)}</td>
                      <td className="text-center">{rightVal == null ? "—" : formatNumber(rightVal, 1)}</td>
                      <td className="text-center">{formatDelta(delta(rightVal, leftVal), unit)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">اختر تسجيلين للمقارنة.</p>
        )}
      </section>

      <section className="space-y-2">
        {logs.length === 0 ? <EmptyState title="لا توجد قياسات محفوظة" /> : logs.map((log) => (
          <article key={log.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="font-bold">{formatArabicDate(log.logged_on)}</div>
              <div className="text-sm text-muted">
                الوزن {log.weight_kg == null ? "—" : `${formatNumber(kgToDisplay(n(log.weight_kg), profile.weight_unit) ?? 0, 1)} ${wUnit}`}
                {log.notes ? ` · ${log.notes}` : ""}
              </div>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-ghost" onClick={() => { setEditing(log); setEntryId(log.id); setOpen(true); }}>تعديل</button>
              <button className="btn btn-danger" onClick={() => void remove(log.id)}>حذف</button>
            </div>
          </article>
        ))}
      </section>

      {open && profile ? (
        <LogForm
          key={editing?.id ?? `new-${params.get("date") ?? "today"}`}
          open={open}
          log={editing}
          initialDate={params.get("date")}
          onClose={() => setOpen(false)}
          onSaved={(id) => { setOpen(false); void load(id); }}
        />
      ) : null}
    </div>
  );
}

function displayValue(value: number | null, key: string, weightUnit: "kg" | "lb", lengthUnit: "cm" | "in") {
  if (value == null) return null;
  return key === "weight_kg" ? kgToDisplay(n(value), weightUnit) : cmToDisplay(n(value), lengthUnit);
}

function PeriodSummary({
  title,
  logs,
  from,
  weightUnit,
  lengthUnit,
}: {
  title: string;
  logs: BodyLog[];
  from: string;
  weightUnit: "kg" | "lb";
  lengthUnit: "cm" | "in";
}) {
  const slice = logs.filter((log) => log.logged_on >= from);
  const newest = slice[0];
  const oldest = slice.at(-1);
  const weightNewest = displayValue(newest?.weight_kg ?? null, "weight_kg", weightUnit, lengthUnit);
  const weightOldest = displayValue(oldest?.weight_kg ?? null, "weight_kg", weightUnit, lengthUnit);
  const waistNewest = displayValue(newest?.waist_cm ?? null, "waist_cm", weightUnit, lengthUnit);
  const waistOldest = displayValue(oldest?.waist_cm ?? null, "waist_cm", weightUnit, lengthUnit);
  return (
    <div className="card p-4">
      <div className="text-sm text-muted">{title}</div>
      <div className="mt-1 text-sm font-bold">
        الوزن: {newest && oldest && newest.id !== oldest.id ? formatDelta(delta(weightNewest, weightOldest), weightUnitLabel(weightUnit)) : "لا توجد مقارنة"}
      </div>
      <div className="mt-1 text-sm">
        الخصر: {newest && oldest && newest.id !== oldest.id ? formatDelta(delta(waistNewest, waistOldest), lengthUnitLabel(lengthUnit)) : "لا توجد مقارنة"}
      </div>
    </div>
  );
}

function initialBodyFields(log: BodyLog | null, profile: NonNullable<ReturnType<typeof useApp>["profile"]>) {
  const next: Record<string, string> = {};
  for (const field of BODY_FIELDS) {
    const raw = log?.[field.key];
    if (raw == null) next[field.key] = "";
    else {
      const shown = field.kind === "weight"
        ? kgToDisplay(n(raw), profile.weight_unit)
        : cmToDisplay(n(raw), profile.length_unit);
      next[field.key] = shown == null ? "" : String(Math.round(shown * 10) / 10);
    }
  }
  return next;
}

function LogForm({
  open,
  log,
  initialDate,
  onClose,
  onSaved,
}: {
  open: boolean;
  log: BodyLog | null;
  initialDate: string | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const { profile, toast } = useApp();
  const [date, setDate] = useState(log?.logged_on ?? (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : todayISO()));
  const [notes, setNotes] = useState(log?.notes ?? "");
  const [fields, setFields] = useState<Record<string, string>>(() => (profile ? initialBodyFields(log, profile) : {}));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    const supabase = createClient();
    const userId = await currentUserId();
    const payload: Record<string, unknown> = {
      user_id: userId,
      logged_on: date,
      notes: notes || null,
    };
    for (const field of BODY_FIELDS) {
      const raw = fields[field.key];
      if (!raw) payload[field.key] = null;
      else payload[field.key] = field.kind === "weight"
        ? displayToKg(Number(raw), profile.weight_unit)
        : displayToCm(Number(raw), profile.length_unit);
    }
    const result = log
      ? await supabase.from("body_logs").update(payload).eq("id", log.id).select("*").single()
      : await supabase.from("body_logs").insert(payload).select("*").single();
    if (result.error || !result.data) {
      toast(result.error?.message || "تعذر الحفظ", "err");
      return;
    }
    toast("حُفظ القياس");
    onSaved(result.data.id as string);
  }

  if (!profile) return null;
  return (
    <Modal open={open} title={log ? "تعديل القياس" : "تسجيل قياس"} onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">التاريخ<input className="field mt-1" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
        {BODY_FIELDS.map((field) => (
          <label key={field.key} className="text-sm">
            {field.label} ({field.kind === "weight" ? weightUnitLabel(profile.weight_unit) : lengthUnitLabel(profile.length_unit)})
            <input className="field mt-1" type="number" step="0.1" value={fields[field.key] ?? ""} onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))} />
          </label>
        ))}
        <label className="text-sm sm:col-span-2">ملاحظات<textarea className="field mt-1" value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <button className="btn btn-primary sm:col-span-2">حفظ</button>
      </form>
    </Modal>
  );
}

export default function BodyPage() {
  return (
    <Suspense>
      <BodyInner />
    </Suspense>
  );
}
