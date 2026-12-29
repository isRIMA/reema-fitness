"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { BodyDiagram } from "@/components/body/BodyDiagram";
import { RulerPicker } from "@/components/body/RulerPicker";
import { EmptyState } from "@/components/ui/EmptyState";
import { currentUserId, n } from "@/lib/db";
import { formatArabicDate, formatNumber, todayISO } from "@/lib/format";
import { delta } from "@/lib/calc/compare";
import { cmToDisplay, displayToCm, displayToKg, kgToDisplay, lengthUnitLabel, weightUnitLabel } from "@/lib/units";
import { BODY_FIELDS, type BodyLog } from "@/lib/types";

const FIGURE_FIELDS = BODY_FIELDS.filter((field) => field.key !== "weight_kg");

const WIZARD = [
  { key: "chest_cm", label: "الصدر" },
  { key: "waist_cm", label: "الخصر" },
  { key: "abdomen_cm", label: "البطن" },
  { key: "hips_cm", label: "الأرداف" },
  { key: "right_arm_cm", label: "الذراع الأيمن" },
  { key: "left_arm_cm", label: "الذراع الأيسر" },
  { key: "right_thigh_cm", label: "الفخذ الأيمن" },
  { key: "left_thigh_cm", label: "الفخذ الأيسر" },
] as const;

type MeasureKey = (typeof WIZARD)[number]["key"];

function BodyInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const [logs, setLogs] = useState<BodyLog[]>([]);
  const [spot, setSpot] = useState("chest");
  const [entryId, setEntryId] = useState("");
  const [choiceOpen, setChoiceOpen] = useState(params.get("add") === "1");
  const [weightOpen, setWeightOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [weightValue, setWeightValue] = useState(65);
  const [wizardStep, setWizardStep] = useState(0);
  const [wizardValues, setWizardValues] = useState<Record<MeasureKey, number | null>>({
    chest_cm: null,
    waist_cm: null,
    abdomen_cm: null,
    hips_cm: null,
    right_arm_cm: null,
    left_arm_cm: null,
    right_thigh_cm: null,
    left_thigh_cm: null,
  });
  const [wizardCurrent, setWizardCurrent] = useState(70);
  const [saving, setSaving] = useState(false);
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

  const entryIndex = Math.max(0, logs.findIndex((log) => log.id === entryId));
  const entry = logs[entryIndex] ?? null;
  const older = logs[entryIndex + 1] ?? null;
  const newer = entryIndex > 0 ? logs[entryIndex - 1] : null;

  const latestWeightLog = useMemo(() => logs.find((log) => log.weight_kg != null) ?? null, [logs]);
  const previousWeightLog = useMemo(() => {
    if (!latestWeightLog) return null;
    return logs.find((log) => log.id !== latestWeightLog.id && log.weight_kg != null) ?? null;
  }, [logs, latestWeightLog]);

  function lastMeasure(key: MeasureKey): number {
    const found = logs.find((log) => log[key] != null);
    const shown = found ? cmToDisplay(n(found[key]), profile?.length_unit ?? "cm") : null;
    return shown == null ? 70 : Math.round(shown * 10) / 10;
  }

  function openWeight() {
    const last = latestWeightLog ? kgToDisplay(n(latestWeightLog.weight_kg), profile?.weight_unit ?? "kg") : null;
    setWeightValue(last == null ? 65 : Math.round(last * 10) / 10);
    setChoiceOpen(false);
    setWeightOpen(true);
  }

  function openWizard() {
    const start = lastMeasure("chest_cm");
    setWizardStep(0);
    setWizardCurrent(start);
    setWizardValues({
      chest_cm: null,
      waist_cm: null,
      abdomen_cm: null,
      hips_cm: null,
      right_arm_cm: null,
      left_arm_cm: null,
      right_thigh_cm: null,
      left_thigh_cm: null,
    });
    setChoiceOpen(false);
    setWizardOpen(true);
  }

  async function saveWeight() {
    if (!profile) return;
    setSaving(true);
    const supabase = createClient();
    const userId = await currentUserId();
    const kg = displayToKg(weightValue, profile.weight_unit);
    const today = logs.find((log) => log.logged_on === todayISO());
    const result = today
      ? await supabase.from("body_logs").update({ weight_kg: kg }).eq("id", today.id).select("id").single()
      : await supabase.from("body_logs").insert({ user_id: userId, logged_on: todayISO(), weight_kg: kg }).select("id").single();
    setSaving(false);
    if (result.error || !result.data) {
      toast(result.error?.message || "تعذر حفظ الوزن", "err");
      return;
    }
    toast("حُفظ الوزن");
    setWeightOpen(false);
    await load(result.data.id as string);
  }

  async function saveWizard(values: Record<MeasureKey, number | null>) {
    if (!profile) return;
    setSaving(true);
    const supabase = createClient();
    const userId = await currentUserId();
    const payload: Record<string, unknown> = { logged_on: todayISO() };
    for (const field of WIZARD) {
      const value = values[field.key];
      if (value != null) payload[field.key] = displayToCm(value, profile.length_unit);
    }
    const today = logs.find((log) => log.logged_on === todayISO());
    const result = today
      ? await supabase.from("body_logs").update(payload).eq("id", today.id).select("id").single()
      : await supabase.from("body_logs").insert({ ...payload, user_id: userId }).select("id").single();
    setSaving(false);
    if (result.error || !result.data) {
      toast(result.error?.message || "تعذر حفظ القياسات", "err");
      return;
    }
    toast("حُفظت القياسات");
    setWizardOpen(false);
    await load(result.data.id as string);
  }

  function commitStep(skip: boolean) {
    const field = WIZARD[wizardStep];
    const nextValues = { ...wizardValues, [field.key]: skip ? null : wizardCurrent };
    setWizardValues(nextValues);
    if (wizardStep >= WIZARD.length - 1) {
      void saveWizard(nextValues);
      return;
    }
    const nextStep = wizardStep + 1;
    setWizardStep(nextStep);
    setWizardCurrent(lastMeasure(WIZARD[nextStep].key));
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

  const weightShown = latestWeightLog ? kgToDisplay(n(latestWeightLog.weight_kg), profile.weight_unit) : null;
  const previousWeight = previousWeightLog ? kgToDisplay(n(previousWeightLog.weight_kg), profile.weight_unit) : null;
  const weightChange = delta(weightShown, previousWeight);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">قياسات الجسم</h1>
        <button
          type="button"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal text-white shadow-sm"
          aria-label="تسجيل قياس"
          onClick={() => setChoiceOpen(true)}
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
          if (dx > 0 && older) setEntryId(older.id);
          if (dx < 0 && newer) setEntryId(newer.id);
        }}
      >
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-soft text-teal-deep disabled:opacity-35"
            aria-label="القياس الأقدم"
            disabled={!older}
            onClick={() => older && setEntryId(older.id)}
          >
            <ChevronRight size={22} />
          </button>
          <div className="text-center text-xs text-muted">{entry ? formatArabicDate(entry.logged_on) : "لا يوجد قياس بعد"}</div>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-soft text-teal-deep disabled:opacity-35"
            aria-label="القياس الأحدث"
            disabled={!newer}
            onClick={() => newer && setEntryId(newer.id)}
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
            onSelect={setSpot}
          />
        ) : (
          <EmptyState title="لا توجد قياسات محفوظة" hint="أضيفي القياسات من زر الإضافة." />
        )}
      </section>

      <section className="mx-auto flex w-full max-w-[280px] flex-col items-center rounded-[36px] bg-white px-4 pb-4 pt-3 shadow-[var(--shadow)]">
        <div className="relative w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/body/scale.png" alt="" className="h-auto w-full" />
          <div
            className="absolute flex items-end justify-center overflow-hidden rounded-[10px] px-1 pb-[5px]"
            dir="ltr"
            style={{ left: "32.58%", top: "11.69%", width: "34.47%", height: "13.91%", background: "#d6e7e9" }}
          >
            <span
              className="leading-none text-[#2c3438]"
              dir="ltr"
              style={{
                fontFamily: '"DSEG7 Classic", sans-serif',
                fontSize: weightShown != null && Math.abs(weightShown) >= 100 ? 15 : 22,
                letterSpacing: "0.02em",
              }}
            >
              {weightShown == null ? "—" : formatNumber(weightShown, 1)}
            </span>
            {weightShown == null ? null : (
              <span className="mb-[1px] ml-[3px] text-[9px] font-semibold lowercase leading-none text-[#2c3438]" dir="ltr">
                {profile.weight_unit === "kg" ? "kg" : wUnit}
              </span>
            )}
          </div>
        </div>
        <div className="mt-2 text-sm font-bold text-muted">
          {weightChange ? `${weightChange.absolute > 0 ? "+" : ""}${weightChange.absolute} ${wUnit}` : "لا يوجد وزن سابق"}
        </div>
      </section>

      {choiceOpen ? (
        <div className="fixed inset-0 z-40 flex items-end bg-black/30 p-4" onClick={() => setChoiceOpen(false)}>
          <div className="w-full space-y-2 rounded-[28px] bg-white p-4" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="btn btn-primary w-full" onClick={openWeight}>إضافة وزن</button>
            <button type="button" className="btn btn-lime w-full" onClick={openWizard}>إضافة قياسات (سم)</button>
          </div>
        </div>
      ) : null}

      {weightOpen ? (
        <div className="fixed inset-0 z-50 bg-bg">
          <RulerPicker
            label="الوزن"
            value={weightValue}
            min={30}
            max={200}
            unit={wUnit === "كغ" ? "كجم" : wUnit}
            onChange={setWeightValue}
          />
          <div className="fixed inset-x-0 bottom-0 bg-bg px-4 pb-6">
            <button type="button" className="btn btn-primary w-full py-4 text-lg" disabled={saving} onClick={() => void saveWeight()}>
              متابعة/حفظ
            </button>
          </div>
        </div>
      ) : null}

      {wizardOpen ? (
        <div className="fixed inset-0 z-50 bg-bg">
          <div className="px-4 pt-4 text-center text-sm font-bold text-muted">{wizardStep + 1} من 8</div>
          <RulerPicker
            label={WIZARD[wizardStep].label}
            value={wizardCurrent}
            min={20}
            max={200}
            unit={lUnit}
            onChange={setWizardCurrent}
          />
          <div className="fixed inset-x-0 bottom-0 grid grid-cols-3 gap-2 bg-bg px-4 pb-6">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={wizardStep === 0}
              onClick={() => {
                const prev = wizardStep - 1;
                setWizardStep(prev);
                setWizardCurrent(wizardValues[WIZARD[prev].key] ?? lastMeasure(WIZARD[prev].key));
              }}
            >
              رجوع
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => commitStep(true)}>تخطي</button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={() => commitStep(false)}>
              {wizardStep === WIZARD.length - 1 ? "حفظ" : "التالي"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function displayValue(value: number | null, key: string, weightUnit: "kg" | "lb", lengthUnit: "cm" | "in") {
  if (value == null) return null;
  return key === "weight_kg" ? kgToDisplay(n(value), weightUnit) : cmToDisplay(n(value), lengthUnit);
}

export default function BodyPage() {
  return (
    <Suspense>
      <BodyInner />
    </Suspense>
  );
}
