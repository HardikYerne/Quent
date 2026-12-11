"use client";

import { FlameIcon } from "lucide-react";
import { addDays, dateKey } from "@/lib/dates";
import { useData, useHydrated } from "@/lib/store";
import { streakStats } from "@/lib/streak";

export function useStreak() {
  const { contributions } = useData();
  const hydrated = useHydrated();
  const s = streakStats(contributions);
  const weekStart = addDays(dateKey(), -6);
  const week = contributions.filter((c) => c.date >= weekStart).length;
  return { ...s, week, hydrated };
}

export function StreakStatus() {
  const s = useStreak();
  if (!s.hydrated) return <span className="text-[13px] text-faint">Loading…</span>;
  const [color, text] = s.activeToday
    ? ["text-ok", "You contributed today. Streak is safe."]
    : s.atRisk
      ? ["text-warn", `Log something today to keep your ${s.current}-day streak.`]
      : ["text-muted", "Make a contribution to start a streak."];
  return (
    <span className={`flex items-center gap-1.5 text-[13px] ${color}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {text}
    </span>
  );
}

export function StreakStats() {
  const s = useStreak();
  const v = (x: number | string) => (s.hydrated ? x : "–");
  const stats = [
    { label: "Current streak", value: v(s.current), unit: s.current === 1 ? "day" : "days", hot: true },
    { label: "Longest streak", value: v(s.longest), unit: s.longest === 1 ? "day" : "days" },
    { label: "Last 7 days", value: v(s.week), unit: "contrib." },
    { label: "Total", value: v(s.total), unit: "contrib." },
  ];
  return (
    <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
      {stats.map((st) => (
        <div key={st.label} className="bg-panel px-4 py-3">
          <div className="text-xs text-muted">{st.label}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            {st.hot && <FlameIcon size={15} className={s.activeToday ? "self-center text-accent" : "self-center text-faint"} fill={s.activeToday ? "currentColor" : "none"} />}
            <span className="font-mono text-xl font-semibold tracking-tight">{st.value}</span>
            <span className="text-xs text-faint">{st.unit}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
