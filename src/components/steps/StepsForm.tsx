"use client";

import { FormEvent, useState } from "react";
import { dailyStepsSchema } from "@/lib/validations";
import { formatNumber } from "@/lib/format";

export function StepsForm({
  initial,
  goal,
  saving,
  onSubmit,
}: {
  initial: number | null;
  goal: number;
  saving: boolean;
  onSubmit: (steps: number) => Promise<void> | void;
}) {
  const [value, setValue] = useState(initial == null ? "" : String(initial));
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = dailyStepsSchema.safeParse({ steps: value });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "أدخلي عدد الخطوات");
      return;
    }
    setError("");
    await onSubmit(parsed.data.steps);
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <p className="text-sm text-muted">الهدف اليومي {formatNumber(goal)} خطوة. قيمة واحدة لكل يوم، ويمكن تعديلها لاحقاً.</p>
      <label className="block text-sm">عدد الخطوات
        <input
          className="field mt-1"
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {error ? <p className="text-sm text-coral">{error}</p> : null}
      <button className="btn btn-primary w-full" disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ الخطوات"}</button>
    </form>
  );
}
