import { addDays, dateKey } from "./dates";
import type { Contribution } from "./store";

export function countsByDay(contributions: Contribution[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const c of contributions) map.set(c.date, (map.get(c.date) ?? 0) + 1);
  return map;
}

export type StreakStats = {
  current: number;
  longest: number;
  activeToday: boolean;
  /** Streak is alive from yesterday but nothing logged today yet. */
  atRisk: boolean;
  activeDays: number;
  total: number;
};

export function streakStats(contributions: Contribution[], today = dateKey()): StreakStats {
  const counts = countsByDay(contributions);
  const activeToday = counts.has(today);

  // Current streak: counts back from today, or from yesterday if today is still empty
  // (the streak stays alive until the day is over).
  let day = activeToday ? today : addDays(today, -1);
  let current = 0;
  while (counts.has(day)) {
    current++;
    day = addDays(day, -1);
  }

  const days = [...counts.keys()].filter((k) => k <= today).sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of days) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = k;
  }

  return {
    current,
    longest,
    activeToday,
    atRisk: !activeToday && current > 0,
    activeDays: days.length,
    total: contributions.length,
  };
}

/* ---------- Attendance calendar ---------- */

/**
 * green  = contributed (one automatic contribution: added/updated/completed something)
 * yellow = you logged a contribution yourself that day (single manual log)
 * blue   = multiple contributions that day
 * red    = missed day (after you started tracking, before today)
 * none   = before tracking started, or today with nothing yet
 */
export type DayStatus = "green" | "yellow" | "blue" | "red" | "none";

export type DayInfo = { count: number; manual: number };

export function dayInfo(contributions: Contribution[]): Map<string, DayInfo> {
  const map = new Map<string, DayInfo>();
  for (const c of contributions) {
    const d = map.get(c.date) ?? { count: 0, manual: 0 };
    d.count++;
    if (c.type === "manual") d.manual++;
    map.set(c.date, d);
  }
  return map;
}

export function firstDay(contributions: Contribution[]): string | null {
  let min: string | null = null;
  for (const c of contributions) if (!min || c.date < min) min = c.date;
  return min;
}

export function dayStatus(info: DayInfo | undefined, day: string, today: string, start: string | null): DayStatus {
  if (info && info.count >= 2) return "blue";
  if (info && info.count === 1) return info.manual ? "yellow" : "green";
  if (start && day >= start && day < today) return "red";
  return "none";
}

export const DAY_LEGEND: { status: Exclude<DayStatus, "none">; label: string }[] = [
  { status: "green", label: "Contributed" },
  { status: "yellow", label: "Logged" },
  { status: "blue", label: "Multiple" },
  { status: "red", label: "Missed" },
];
