"use client";

import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { BodyDiagram } from "@/components/body/BodyDiagram";
import { TrendChart } from "@/components/charts/TrendChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { DateStrip } from "@/components/ui/DateStrip";
import { currentUserId, n } from "@/lib/db";
import { addDaysISO, formatArabicDate, formatNumber, formatShortDate, todayISO } from "@/lib/format";
import { delta, formatDelta } from "@/lib/calc/compare";
import { cmToDisplay, displayToCm, displayToKg, kgToDisplay, lengthUnitLabel, weightUnitLabel } from "@/lib/units";
import { BODY_FIELDS, type BodyLog, type CustomMeasurementDef, type CustomMeasurementValue } from "@/lib/types";

function BodyInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const [logs, setLogs] = useState<BodyLog[]>([]);
  const [defs, setDefs] = useState<CustomMeasurementDef[]>([]);
  const [values, setValues] = useState<CustomMeasurementValue[]>([]);
  const [open, setOpen] = useState(params.get("add") === "1" || Boolean(params.get("date")));
  const [editing, setEditing] = useState<BodyLog | null>(null);
  const [metric, setMetric] = useState<(typeof BODY_FIELDS)[number]["key"]>("weight_kg");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [spot, setSpot] = useState("chest");
  const [customName, setCustomName] = useState("");
  const [selectedDate, setSelectedDate] = useState(
    params.get("date") && /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") ?? "") ? (params.get("date") as string) : todayISO(),
  );

  async function load() {
    const supabase = createClient();
    const [logRes, defRes, valueRes] = await Promise.all([
      supabase.from("body_logs").select("*").order("logged_on", { ascending: false }),
      supabase.from("custom_measurement_defs").select("*").order("name"),
      supabase.from("custom_measurement_values").select("*"),
    ]);
    if (logRes.error || defRes.error || valueRes.error) {
      toast(logRes.error?.message || defRes.error?.message || valueRes.error?.message || "تعذر التحميل", "err");
      return;
    }
    const nextLogs = (logRes.data ?? []) as BodyLog[];
    setLogs(nextLogs);
    setDefs((defRes.data ?? []) as CustomMeasurementDef[]);
    setValues((valueRes.data ?? []) as CustomMeasurementValue[]);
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

  async function addDef(event: FormEvent) {
    event.preventDefault();
    const supabase = createClient();
    const userId = await currentUserId();
    const { error } = await supabase.from("custom_measurement_defs").insert({ user_id: userId, name: customName, unit: "cm" });
    if (error) toast(error.message, "err");
    else {
      setCustomName("");
      toast("أُضيف القياس");
      void load();
    }
  }

  async function removeDef(id: string) {
    if (!confirm("حذف هذا القياس المخصص؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("custom_measurement_defs").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else void load();
  }

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;
  const wUnit = weightUnitLabel(profile.weight_unit);
  const lUnit = lengthUnitLabel(profile.length_unit);

  return (
    <div className="space-y-4">
      <DateStrip value={selectedDate} onChange={setSelectedDate} title="قياسات الجسم" />
      <p className="text-center text-sm text-muted">تُحفظ القيم بالمترية وتُعرض حسب وحدتك.</p>
      <div className="flex justify-center">
        <button className="btn btn-primary" onClick={() => { setEditing(null); setOpen(true); }}>تسجيل قياس</button>
      </div>
      {logs.filter((log) => log.logged_on === selectedDate).length ? (
        <p className="text-center text-sm text-muted">قياسات {formatArabicDate(selectedDate)} ظاهرة في السجل أدناه.</p>
      ) : (
        <p className="text-center text-sm text-muted">لا يوجد قياس في هذا اليوم. السجل الكامل ما زال ظاهراً.</p>
      )}

      <section className="grid gap-3 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-2 font-bold">مواقع القياسات</h2>
          <BodyDiagram active={spot} onSelect={(id) => {
            setSpot(id);
            const field = BODY_FIELDS.find((item) => item.key.includes(id) || (id === "chest" && item.key === "chest_cm"));
            if (field) setMetric(field.key);
          }} />
        </div>
        <div className="card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold">تطور القياس</h2>
            <select className="field w-auto" value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}>
              {BODY_FIELDS.map((field) => <option key={field.key} value={field.key}>{field.label}</option>)}
            </select>
          </div>
          {series.length ? <TrendChart data={series} xKey="date" yKey="value" /> : <EmptyState title="لا توجد قياسات لهذا المؤشر" />}
        </div>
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
                {defs.map((def) => {
                  const leftVal = values.find((item) => item.body_log_id === left.id && item.def_id === def.id)?.value ?? null;
                  const rightVal = values.find((item) => item.body_log_id === right.id && item.def_id === def.id)?.value ?? null;
                  return (
                    <tr key={def.id} className="border-t border-line">
                      <td className="py-2">{def.name}</td>
                      <td className="text-center">{leftVal == null ? "—" : formatNumber(n(leftVal), 1)}</td>
                      <td className="text-center">{rightVal == null ? "—" : formatNumber(n(rightVal), 1)}</td>
                      <td className="text-center">{formatDelta(delta(rightVal == null ? null : n(rightVal), leftVal == null ? null : n(leftVal)))}</td>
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

      <section className="card p-4">
        <h2 className="font-bold">قياسات إضافية</h2>
        <form onSubmit={addDef} className="mt-3 flex gap-2">
          <input className="field" placeholder="مثل: العنق" value={customName} onChange={(e) => setCustomName(e.target.value)} required />
          <button className="btn btn-ghost">إضافة</button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {defs.map((def) => (
            <button key={def.id} className="btn btn-ghost" onClick={() => void removeDef(def.id)}>{def.name} · حذف</button>
          ))}
        </div>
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
              <button className="btn btn-ghost" onClick={() => { setEditing(log); setOpen(true); }}>تعديل</button>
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
          defs={defs}
          values={values}
          onClose={() => setOpen(false)}
          onSaved={() => { setOpen(false); void load(); }}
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

function initialCustomFields(log: BodyLog | null, defs: CustomMeasurementDef[], values: CustomMeasurementValue[]) {
  const customNext: Record<string, string> = {};
  if (!log) return customNext;
  for (const def of defs) {
    const found = values.find((item) => item.body_log_id === log.id && item.def_id === def.id);
    customNext[def.id] = found ? String(found.value) : "";
  }
  return customNext;
}

function LogForm({
  open,
  log,
  initialDate,
  defs,
  values,
  onClose,
  onSaved,
}: {
  open: boolean;
  log: BodyLog | null;
  initialDate: string | null;
  defs: CustomMeasurementDef[];
  values: CustomMeasurementValue[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { profile, toast } = useApp();
  const [date, setDate] = useState(log?.logged_on ?? (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : todayISO()));
  const [notes, setNotes] = useState(log?.notes ?? "");
  const [fields, setFields] = useState<Record<string, string>>(() => (profile ? initialBodyFields(log, profile) : {}));
  const [custom, setCustom] = useState<Record<string, string>>(() => initialCustomFields(log, defs, values));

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
    const logId = result.data.id as string;
    const rows = defs
      .filter((def) => custom[def.id])
      .map((def) => ({ body_log_id: logId, def_id: def.id, user_id: userId, value: Number(custom[def.id]) }));
    if (log) await supabase.from("custom_measurement_values").delete().eq("body_log_id", logId);
    if (rows.length) {
      const { error } = await supabase.from("custom_measurement_values").insert(rows);
      if (error) {
        toast(error.message, "err");
        return;
      }
    }
    toast("حُفظ القياس");
    onSaved();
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
        {defs.map((def) => (
          <label key={def.id} className="text-sm">{def.name}
            <input className="field mt-1" type="number" step="0.1" value={custom[def.id] ?? ""} onChange={(e) => setCustom((prev) => ({ ...prev, [def.id]: e.target.value }))} />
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
