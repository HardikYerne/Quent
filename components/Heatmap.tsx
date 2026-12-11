"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, dateKey, formatDay, parseKey } from "@/lib/dates";
import { DAY_LEGEND, dayInfo, dayStatus, firstDay, type DayStatus } from "@/lib/streak";
import type { Contribution } from "@/lib/store";

const DAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

const COLOR: Record<DayStatus, string> = {
  green: "var(--day-green)",
  yellow: "var(--day-yellow)",
  blue: "var(--day-blue)",
  red: "var(--day-red)",
  none: "var(--day-empty)",
};

const DESCRIBE: Record<DayStatus, string> = {
  green: "Contributed",
  yellow: "Logged a contribution",
  blue: "Multiple contributions",
  red: "Missed",
  none: "No contributions",
};

type Props = {
  contributions: Contribution[];
  weeks?: number;
  selected?: string | null;
  onSelect?: (day: string | null) => void;
};

const GAP = 3;
const LABEL_W = 28;

/** Attendance calendar: one column per week (Sunday on top), one colored cell per day. Cells grow to fill the width. */
export function Heatmap({ contributions, weeks = 53, selected, onSelect }: Props) {
  const today = dateKey();
  const gridStart = addDays(today, -((weeks - 1) * 7 + parseKey(today).getDay()));
  const info = dayInfo(contributions);
  const start = firstDay(contributions);

  // Size cells from the container width: between 10px (scrolls) and 22px.
  const boxRef = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState(12);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const fit = () => {
      const size = (el.clientWidth - LABEL_W) / weeks - GAP;
      setCell(Math.max(10, Math.min(22, size)));
      el.scrollLeft = el.scrollWidth;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [weeks]);

  const columns: string[][] = [];
  for (let w = 0; w < weeks; w++) {
    columns.push(Array.from({ length: 7 }, (_, d) => addDays(gridStart, w * 7 + d)));
  }

  const totals: Record<DayStatus, number> = { green: 0, yellow: 0, blue: 0, red: 0, none: 0 };
  columns.flat().forEach((day) => day <= today && totals[dayStatus(info.get(day), day, today, start)]++);

  const radius = Math.max(2, Math.round(cell / 4.5));
  const sq = { width: cell, height: cell, borderRadius: radius };

  return (
    <div>
      <div ref={boxRef} className="overflow-x-auto pb-1 pt-0.5">
        <div className="inline-flex text-[10px] text-muted" style={{ gap: GAP }}>
          <div className="sticky left-0 z-10 flex flex-col bg-panel" style={{ width: LABEL_W - GAP, gap: GAP, paddingTop: 16 }}>
            {DAY_LABELS.map((l, i) => (
              <span key={i} className="flex items-center" style={{ height: cell }}>
                {l}
              </span>
            ))}
          </div>
          {columns.map((col, w) => {
            const first = parseKey(col[0]);
            const prev = w > 0 ? parseKey(columns[w - 1][0]) : null;
            const showMonth = !prev || prev.getMonth() !== first.getMonth();
            return (
              <div key={col[0]} className="flex flex-col" style={{ width: cell, gap: GAP }}>
                <span className="overflow-visible whitespace-nowrap" style={{ height: 13, lineHeight: "13px" }}>
                  {showMonth && w < weeks - 2 ? first.toLocaleDateString(undefined, { month: "short" }) : ""}
                </span>
                {col.map((day) => {
                  if (day > today) return <span key={day} style={sq} />;
                  const d = info.get(day);
                  const status = dayStatus(d, day, today, start);
                  const isSel = selected === day;
                  const isToday = day === today;
                  const n = d?.count ?? 0;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={onSelect ? () => onSelect(isSel ? null : day) : undefined}
                      title={`${formatDay(day)} · ${DESCRIBE[status]}${n ? ` (${n})` : ""}${isToday && !n ? " yet today" : ""}`}
                      className={`shrink-0 transition-transform hover:scale-125 ${onSelect ? "cursor-pointer" : "cursor-default"}`}
                      style={{
                        ...sq,
                        background: COLOR[status],
                        boxShadow: isSel
                          ? "0 0 0 2px var(--panel), 0 0 0 4px var(--accent-ink)"
                          : isToday
                            ? "inset 0 0 0 1.5px var(--accent-ink)"
                            : undefined,
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span style={{ ...sq, width: 11, height: 11, borderRadius: 3, background: "var(--day-empty)", boxShadow: "inset 0 0 0 1.5px var(--accent-ink)" }} />
          Today
        </span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {DAY_LEGEND.map((l) => (
            <span key={l.status} className="flex items-center gap-1.5">
              <span className="rounded-[3px]" style={{ width: 11, height: 11, background: COLOR[l.status] }} />
              {l.label}
              <span className="font-mono text-faint">{totals[l.status]}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
