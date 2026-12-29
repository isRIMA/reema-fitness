import type { SupabaseClient } from "@supabase/supabase-js";
import type { CardioRound, CardioRoundKind } from "@/lib/types";
import { n } from "@/lib/db";

export type RoundDraft = {
  kind: CardioRoundKind;
  duration_minutes: string;
  speed_kmh: string;
  incline: string;
};

export function emptyRound(kind: CardioRoundKind = "fast"): RoundDraft {
  return { kind, duration_minutes: kind === "fast" ? "1" : "2", speed_kmh: kind === "fast" ? "6.5" : "4.5", incline: "" };
}

export function parseDurationMinutes(value: string): number | null {
  const text = value.trim().replace(",", ".");
  if (!text) return null;
  if (text.includes(":")) {
    const [minutesPart, secondsPart] = text.split(":");
    const minutes = Number(minutesPart);
    const seconds = Number(secondsPart);
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || minutes < 0 || seconds < 0 || seconds >= 60) return null;
    const total = minutes + seconds / 60;
    return total > 0 ? Math.round(total * 100) / 100 : null;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : null;
}

export function roundDistanceKm(durationMinutes: number, speedKmh: number): number {
  return Math.round(speedKmh * (durationMinutes / 60) * 1000) / 1000;
}

export function roundsTotals(rounds: { duration_minutes: number; speed_kmh: number }[]) {
  const duration = rounds.reduce((sum, round) => sum + round.duration_minutes, 0);
  const distance = rounds.reduce((sum, round) => sum + roundDistanceKm(round.duration_minutes, round.speed_kmh), 0);
  return {
    duration_minutes: Math.round(duration * 100) / 100,
    distance_km: Math.round(distance * 100) / 100,
  };
}

export function generateIntervalRounds(input: {
  fastMinutes: number;
  fastSpeed: number;
  slowMinutes: number;
  slowSpeed: number;
  count: number;
  fastIncline?: string;
  slowIncline?: string;
}): RoundDraft[] {
  const rounds: RoundDraft[] = [];
  for (let index = 0; index < input.count; index += 1) {
    rounds.push({
      kind: "fast",
      duration_minutes: String(input.fastMinutes),
      speed_kmh: String(input.fastSpeed),
      incline: input.fastIncline?.trim() ?? "",
    });
    rounds.push({
      kind: "slow",
      duration_minutes: String(input.slowMinutes),
      speed_kmh: String(input.slowSpeed),
      incline: input.slowIncline?.trim() ?? "",
    });
  }
  return rounds;
}

function formatRoundMinutes(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function roundsSummary(rounds: Pick<CardioRound, "kind" | "duration_minutes" | "speed_kmh">[]): string {
  if (!rounds.length) return "";
  const fast = rounds.filter((round) => round.kind === "fast");
  const slow = rounds.filter((round) => round.kind === "slow");
  const same = (items: typeof rounds) =>
    items.length > 0 &&
    items.every((item) => n(item.duration_minutes) === n(items[0].duration_minutes) && n(item.speed_kmh) === n(items[0].speed_kmh));
  if (same(fast) && same(slow)) {
    return `${rounds.length} جولات: سريع ${formatRoundMinutes(n(fast[0].duration_minutes))}د @${formatRoundMinutes(n(fast[0].speed_kmh))} / بطيء ${formatRoundMinutes(n(slow[0].duration_minutes))}د @${formatRoundMinutes(n(slow[0].speed_kmh))}`;
  }
  return `${rounds.length} جولات`;
}

export function draftsFromRounds(rounds: CardioRound[]): RoundDraft[] {
  return rounds
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((round) => ({
      kind: round.kind,
      duration_minutes: String(round.duration_minutes),
      speed_kmh: String(round.speed_kmh),
      incline: round.incline ?? "",
    }));
}

export async function replaceCardioRounds(
  supabase: SupabaseClient,
  userId: string,
  cardioLogId: string,
  rounds: { kind: CardioRoundKind; duration_minutes: number; speed_kmh: number; incline: string | null }[],
) {
  const { error: deleteError } = await supabase.from("cardio_rounds").delete().eq("cardio_log_id", cardioLogId);
  if (deleteError) throw deleteError;
  if (!rounds.length) return;
  const { error } = await supabase.from("cardio_rounds").insert(
    rounds.map((round, index) => ({
      user_id: userId,
      cardio_log_id: cardioLogId,
      sort_order: index,
      kind: round.kind,
      duration_minutes: round.duration_minutes,
      speed_kmh: round.speed_kmh,
      incline: round.incline,
    })),
  );
  if (error) throw error;
}
