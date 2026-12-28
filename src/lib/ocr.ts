export type OcrFields = {
  weight_kg: number | null;
  smm_kg: number | null;
  body_fat_mass_kg: number | null;
  pbf: number | null;
  bmi: number | null;
  total_body_water_l: number | null;
  protein_kg: number | null;
  minerals_kg: number | null;
  visceral_fat_level: number | null;
  inbody_score: number | null;
};

const PATTERNS: { key: keyof OcrFields; labels: string[] }[] = [
  { key: "weight_kg", labels: ["weight", "الوزن", "وزن"] },
  { key: "smm_kg", labels: ["skeletal muscle mass", "smm", "الكتلة العضلية", "كتلة العضلات"] },
  { key: "body_fat_mass_kg", labels: ["body fat mass", "كتلة الدهون", "كتلة الدهن"] },
  { key: "pbf", labels: ["percent body fat", "pbf", "نسبة الدهون", "نسبة الدهن"] },
  { key: "bmi", labels: ["bmi", "مؤشر كتلة الجسم"] },
  { key: "total_body_water_l", labels: ["total body water", "tbw", "ماء الجسم", "المياه"] },
  { key: "protein_kg", labels: ["protein", "البروتين"] },
  { key: "minerals_kg", labels: ["minerals", "المعادن"] },
  { key: "visceral_fat_level", labels: ["visceral fat", "الدهون الحشوية"] },
  { key: "inbody_score", labels: ["inbody score", "fitness score", "درجة"] },
];

function firstNumber(text: string): number | null {
  const match = text.replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const value = Number(match[0]);
  return Number.isFinite(value) ? value : null;
}

export function parseInbodyText(raw: string): OcrFields {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const lower = raw.toLowerCase();
  const result: OcrFields = {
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

  for (const pattern of PATTERNS) {
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].toLowerCase();
      if (!pattern.labels.some((label) => line.includes(label.toLowerCase()))) continue;
      const same = firstNumber(lines[i].replace(/[^\d.,-]/g, " "));
      const next = lines[i + 1] ? firstNumber(lines[i + 1]) : null;
      result[pattern.key] = same ?? next;
      if (result[pattern.key] != null) break;
    }
    if (result[pattern.key] == null) {
      for (const label of pattern.labels) {
        const idx = lower.indexOf(label.toLowerCase());
        if (idx < 0) continue;
        const slice = raw.slice(idx, idx + 40);
        const value = firstNumber(slice);
        if (value != null) {
          result[pattern.key] = value;
          break;
        }
      }
    }
  }

  return result;
}

export async function extractTextFromFile(file: File): Promise<string> {
  if (file.type === "application/pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await pdfjs.getDocument({ data }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
    }
    const text = pages.join("\n").trim();
    if (text.length > 20) return text;
  }

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["ara", "eng"]);
  try {
    const { data } = await worker.recognize(file);
    return data.text || "";
  } finally {
    await worker.terminate();
  }
}
