import type { LengthUnit, WeightUnit } from "@/lib/types";

export const KG_TO_LB = 2.2046226218;
export const CM_TO_IN = 0.3937007874;

export function kgToDisplay(kg: number | null | undefined, unit: WeightUnit): number | null {
  if (kg == null) return null;
  return unit === "lb" ? kg * KG_TO_LB : kg;
}

export function displayToKg(value: number, unit: WeightUnit): number {
  return unit === "lb" ? value / KG_TO_LB : value;
}

export function cmToDisplay(cm: number | null | undefined, unit: LengthUnit): number | null {
  if (cm == null) return null;
  return unit === "in" ? cm * CM_TO_IN : cm;
}

export function displayToCm(value: number, unit: LengthUnit): number {
  return unit === "in" ? value / CM_TO_IN : value;
}

export function weightUnitLabel(unit: WeightUnit): string {
  return unit === "lb" ? "رطل" : "كغ";
}

export function lengthUnitLabel(unit: LengthUnit): string {
  return unit === "in" ? "إنش" : "سم";
}

export function roundTo(value: number, digits = 1): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}
