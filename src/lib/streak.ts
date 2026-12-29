import { addDaysISO } from "@/lib/format";

export function foodWorkoutStreak(
  completeDays: Iterable<string>,
  today: string,
): number {
  const done = new Set(completeDays);
  let cursor = done.has(today) ? today : addDaysISO(today, -1);
  let count = 0;
  while (done.has(cursor)) {
    count += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return count;
}

export function dailyWorkoutGoalPercent(strengthToday: boolean, cardioToday: boolean): number {
  return (strengthToday ? 50 : 0) + (cardioToday ? 50 : 0);
}
