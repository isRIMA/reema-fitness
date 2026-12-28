"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { TrendChart } from "@/components/charts/TrendChart";
import { currentUserId, n } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { formatArabicDate, formatShortDate, todayISO } from "@/lib/format";
import { analyzeBodyComposition, delta, formatDelta } from "@/lib/calc/compare";
import { extractTextFromFile, parseInbodyText, type OcrFields } from "@/lib/ocr";
import { INBODY_FIELDS, type InbodyReport } from "@/lib/types";

const EMPTY: OcrFields = {
  weight_kg: null,
  smm_kg: null,
  body_fat_mass_kg: null,
  pbf: null,
  bmi: null,
  total_body_water_l: null,
  protein_kg: null,
  minerals_kg: null,
  visceral_fat_level: null,
  inbody_score: null,
};

function InbodyInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const [reports, setReports] = useState<InbodyReport[]>([]);
  const [open, setOpen] = useState(params.get("add") === "1");
  const [editing, setEditing] = useState<InbodyReport | null>(null);
  const [metric, setMetric] = useState<(typeof INBODY_FIELDS)[number]["key"]>("smm_kg");

  async function load() {
    const supabase = createClient();
    const { data, error } = await supabase.from("inbody_reports").select("*").order("report_date", { ascending: false });
    if (error) toast(error.message, "err");
    else setReports((data ?? []) as InbodyReport[]);
  }

  useEffect(() => {
    if (!profile) return;
    let active = true;
    async function loadReports() {
      await load();
      if (!active) return;
    }
    void loadReports();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  async function remove(report: InbodyReport) {
    if (!confirm("حذف هذا التقرير؟")) return;
    const supabase = createClient();
    if (report.file_path) await supabase.storage.from("inbody-files").remove([report.file_path]);
    const { error } = await supabase.from("inbody_reports").delete().eq("id", report.id);
    if (error) toast(error.message, "err");
    else {
      toast("تم الحذف");
      void load();
    }
  }

  async function openFile(path: string) {
    const supabase = createClient();
    const { data, error } = await supabase.storage.from("inbody-files").createSignedUrl(path, 60 * 10);
    if (error || !data) toast(error?.message || "تعذر فتح الملف", "err");
    else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;
  const newest = reports[0];
  const previous = reports[1];
  const analysis = newest ? analyzeBodyComposition(newest, previous ?? null) : "";
  const series = reports
    .slice()
    .reverse()
    .filter((report) => report[metric] != null)
    .map((report) => ({ date: formatShortDate(report.report_date), value: n(report[metric]) }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">تقارير InBody</h1>
          <p className="text-sm text-muted">العضل والدهون يُقيَّمان بشكل منفصل عن الوزن.</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setEditing(null); setOpen(true); }}>إضافة تقرير</button>
      </div>

      {newest ? (
        <section className="card p-4">
          <h2 className="font-bold">مقارنة آخر تقرير بالسابق</h2>
          <p className="mt-2 text-sm">{analysis}</p>
          {previous ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted">
                    <th className="py-2 text-right">المؤشر</th>
                    <th>السابق</th>
                    <th>الحالي</th>
                    <th>الفرق</th>
                  </tr>
                </thead>
                <tbody>
                  {INBODY_FIELDS.map((field) => (
                    <tr key={field.key} className="border-t border-line">
                      <td className="py-2">{field.label}</td>
                      <td className="text-center">{previous[field.key] ?? "—"}</td>
                      <td className="text-center">{newest[field.key] ?? "—"}</td>
                      <td className="text-center">{formatDelta(delta(nOr(newest[field.key]), nOr(previous[field.key])), field.unit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ) : (
        <EmptyState title="لا توجد تقارير بعد" hint="ارفع ملف PDF أو صورة أو أدخل القيم يدوياً" />
      )}

      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-bold">التطور</h2>
          <select className="field w-auto" value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}>
            {INBODY_FIELDS.map((field) => <option key={field.key} value={field.key}>{field.label}</option>)}
          </select>
        </div>
        <TrendChart data={series} xKey="date" yKey="value" />
      </section>

      <section className="space-y-2">
        {reports.map((report) => (
          <article key={report.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="font-bold">{formatArabicDate(report.report_date, false)}</div>
              <div className="text-sm text-muted">
                وزن {report.weight_kg ?? "—"} · عضل {report.smm_kg ?? "—"} · دهون {report.body_fat_mass_kg ?? "—"} · PBF {report.pbf ?? "—"}%
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {report.file_path ? <button className="btn btn-ghost" onClick={() => void openFile(report.file_path!)}>الملف</button> : null}
              <button className="btn btn-ghost" onClick={() => { setEditing(report); setOpen(true); }}>تعديل</button>
              <button className="btn btn-danger" onClick={() => void remove(report)}>حذف</button>
            </div>
          </article>
        ))}
      </section>

      {open ? (
        <ReportForm
          key={editing?.id ?? "new"}
          open={open}
          report={editing}
          onClose={() => setOpen(false)}
          onSaved={() => { setOpen(false); void load(); }}
        />
      ) : null}
    </div>
  );
}

function nOr(value: number | null) {
  return value == null ? null : n(value);
}

function ReportForm({
  open,
  report,
  onClose,
  onSaved,
}: {
  open: boolean;
  report: InbodyReport | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useApp();
  const [date, setDate] = useState(report?.report_date ?? todayISO());
  const [fields, setFields] = useState<OcrFields>(() => {
    const next = { ...EMPTY };
    for (const field of INBODY_FIELDS) next[field.key] = report?.[field.key] ?? null;
    return next;
  });
  const [notes, setNotes] = useState(report?.notes ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [ocrText, setOcrText] = useState(report?.ocr_text ?? "");
  const [busy, setBusy] = useState(false);

  async function runOcr() {
    if (!file) {
      toast("اختر ملفاً أولاً", "err");
      return;
    }
    setBusy(true);
    try {
      const text = await extractTextFromFile(file);
      setOcrText(text);
      const parsed = parseInbodyText(text);
      setFields((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(parsed) as (keyof OcrFields)[]) {
          if (parsed[key] != null) next[key] = parsed[key];
        }
        return next;
      });
      toast("استُخرجت القيم للمراجعة. راجعها قبل الحفظ.");
    } catch (err) {
      toast(errorMessage(err, "تعذر استخراج النص. يمكنك الإدخال اليدوي."), "err");
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const supabase = createClient();
      const userId = await currentUserId(supabase);
      let filePath = report?.file_path ?? null;
      let fileName = report?.file_name ?? null;
      let fileMime = report?.file_mime ?? null;
      if (file) {
        const ext = file.name.split(".").pop() || "bin";
        filePath = `${userId}/${crypto.randomUUID()}.${ext}`;
        const upload = await supabase.storage.from("inbody-files").upload(filePath, file, { contentType: file.type });
        if (upload.error) throw upload.error;
        fileName = file.name;
        fileMime = file.type;
      }
      const payload = {
        user_id: userId,
        report_date: date,
        file_path: filePath,
        file_name: fileName,
        file_mime: fileMime,
        notes: notes || null,
        ocr_text: ocrText || null,
        ...fields,
      };
      const result = report
        ? await supabase.from("inbody_reports").update(payload).eq("id", report.id)
        : await supabase.from("inbody_reports").insert(payload);
      if (result.error) throw result.error;
      toast("حُفظ التقرير");
      onSaved();
    } catch (err) {
      toast(errorMessage(err, "تعذر الحفظ"), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={report ? "تعديل التقرير" : "تقرير InBody"} onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">التاريخ<input className="field mt-1" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
        <label className="text-sm">ملف PDF أو صورة
          <input className="field mt-1" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <button type="button" className="btn btn-ghost sm:col-span-2" disabled={busy} onClick={() => void runOcr()}>
          {busy ? "جارٍ الاستخراج..." : "استخراج القيم من الملف للمراجعة"}
        </button>
        {INBODY_FIELDS.map((field) => (
          <label key={field.key} className="text-sm">{field.label} {field.unit}
            <input
              className="field mt-1"
              type="number"
              step="0.1"
              value={fields[field.key] ?? ""}
              onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value === "" ? null : Number(e.target.value) }))}
            />
          </label>
        ))}
        <label className="text-sm sm:col-span-2">ملاحظات<textarea className="field mt-1" value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        {ocrText ? <pre className="max-h-32 overflow-auto rounded-2xl bg-bg p-3 text-xs sm:col-span-2">{ocrText}</pre> : null}
        <button className="btn btn-primary sm:col-span-2" disabled={busy}>حفظ بعد المراجعة</button>
      </form>
    </Modal>
  );
}

export default function InbodyPage() {
  return (
    <Suspense>
      <InbodyInner />
    </Suspense>
  );
}
