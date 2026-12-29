import type { SupabaseClient } from "@supabase/supabase-js";
import type { CardioLog, CardioRound } from "@/lib/types";
import { n } from "@/lib/db";

export type RoundDraft = {
  difficulty_level: string;
  duration_minutes: string;
};

export function emptyRound(): RoundDraft {
  return { difficulty_level: "", duration_minutes: "" };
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

export function parseLevel(value: string): number | null {
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function roundsDuration(rounds: { duration_minutes: number }[]): number {
  const duration = rounds.reduce((sum, round) => sum + round.duration_minutes, 0);
  return Math.round(duration * 100) / 100;
}

export function generateIntervalRounds(input: {
  levelA: number;
  minutesA: number;
  levelB: number;
  minutesB: number;
  count: number;
}): RoundDraft[] {
  const rounds: RoundDraft[] = [];
  for (let index = 0; index < input.count; index += 1) {
    rounds.push({ difficulty_level: String(input.levelA), duration_minutes: String(input.minutesA) });
    rounds.push({ difficulty_level: String(input.levelB), duration_minutes: String(input.minutesB) });
  }
  return rounds;
}

function formatAmount(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function roundsSummary(
  rounds: Pick<CardioRound, "duration_minutes" | "difficulty_level">[],
  log?: Pick<CardioLog, "duration_minutes" | "distance_km" | "calories_burned">,
): string {
  if (!rounds.length) return "";
  const minutes = log ? n(log.duration_minutes) : roundsDuration(rounds.map((round) => ({ duration_minutes: n(round.duration_minutes) })));
  const levels = rounds.map((round) => round.difficulty_level).filter((level): level is number => level != null).map((level) => n(level));
  const parts = [`${rounds.length} جولات`, `${formatAmount(minutes)} د`];
  if (levels.length) {
    const min = Math.min(...levels);
    const max = Math.max(...levels);
    parts.push(min === max ? `لفل ${formatAmount(min)}` : `لفل ${formatAmount(min)}–${formatAmount(max)}`);
  }
  if (log?.distance_km != null) parts.push(`${formatAmount(n(log.distance_km))} كم`);
  if (log?.calories_burned != null) parts.push(`${formatAmount(n(log.calories_burned))} سعرة`);
  return parts.join(" · ");
}

export function draftsFromRounds(rounds: CardioRound[]): RoundDraft[] {
  return rounds
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((round) => ({
      difficulty_level: round.difficulty_level == null ? "" : String(round.difficulty_level),
      duration_minutes: String(round.duration_minutes),
    }));
}

export async function replaceCardioRounds(
  supabase: SupabaseClient,
  userId: string,
  cardioLogId: string,
  rounds: { difficulty_level: number; duration_minutes: number }[],
) {
  const { error: deleteError } = await supabase.from("cardio_rounds").delete().eq("cardio_log_id", cardioLogId);
  if (deleteError) throw deleteError;
  if (!rounds.length) return;
  const { error } = await supabase.from("cardio_rounds").insert(
    rounds.map((round, index) => ({
      user_id: userId,
      cardio_log_id: cardioLogId,
      sort_order: index,
      difficulty_level: round.difficulty_level,
      duration_minutes: round.duration_minutes,
      kind: null,
      speed_kmh: null,
      incline: null,
    })),
  );
  if (error) throw error;
}
