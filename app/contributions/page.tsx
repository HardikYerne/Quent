"use client";

import { CalendarDaysIcon, CheckIcon, FlameIcon, FolderIcon, MapIcon, WorkflowIcon, DownloadIcon, PenLineIcon, PlusIcon, RefreshCwIcon, UploadIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Heatmap } from "@/components/Heatmap";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { QuickLog } from "@/components/QuickLog";
import { StreakStats, StreakStatus } from "@/components/Streak";
import { formatDay } from "@/lib/dates";
import {
  contributionHref,
  deleteContribution,
  exportData,
  importData,
  useData,
  type ContributionType,
} from "@/lib/store";
import { toast } from "@/lib/ui";

const COUNTS = [
  { icon: FolderIcon, text: "Creating or updating a project or topic" },
  { icon: WorkflowIcon, text: "Editing a workflow (once a day each)" },
  { icon: MapIcon, text: "Checking off a roadmap item" },
  { icon: PenLineIcon, text: "Anything you log here" },
];

const TYPE_ICON: Record<ContributionType, React.ReactNode> = {
  created: <PlusIcon size={12} />,
  updated: <RefreshCwIcon size={11} />,
  completed: <CheckIcon size={12} />,
  manual: <PenLineIcon size={11} />,
};

export default function ActivityPage() {
  const { contributions } = useData();
  const [selected, setSelected] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const list = selected ? contributions.filter((c) => c.date === selected) : contributions;
  const byDay = new Map<string, typeof contributions>();
  [...list]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .forEach((c) => byDay.set(c.date, [...(byDay.get(c.date) ?? []), c]));

  function download() {
    const blob = new Blob([exportData()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `quant-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function upload(file: File) {
    if (!confirm("Importing replaces everything currently stored in this browser. Continue?")) return;
    try {
      importData(await file.text());
      toast("Backup imported");
    } catch (err) {
      alert(`Import failed: ${(err as Error).message}`);
    }
  }

  return (
    <>
      <PageHeader crumbs={[{ label: "Activity" }]}>
        <button className="btn" onClick={download}>
          <DownloadIcon size={13} /> Export
        </button>
        <button className="btn" onClick={() => fileRef.current?.click()}>
          <UploadIcon size={13} /> Import
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = "";
          }}
        />
      </PageHeader>
      <PageBody>
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight">Activity</h1>
          <div className="mt-1">
            <StreakStatus />
          </div>
        </div>

        <section className="panel overflow-hidden">
          <StreakStats />
          <div className="border-t border-line p-4">
            <Heatmap contributions={contributions} selected={selected} onSelect={setSelected} />
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <section className="min-w-0">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="section-title">History</h2>
              {selected && (
                <button className="badge hover:text-fg" onClick={() => setSelected(null)}>
                  {formatDay(selected)} <XIcon size={11} />
                </button>
              )}
            </div>
            {byDay.size === 0 ? (
              <div className="panel flex flex-col items-center px-6 py-10 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <CalendarDaysIcon size={20} />
                </span>
                <div className="text-[14px] font-medium">
                  {selected ? `Nothing logged on ${formatDay(selected)}` : "Your history starts today"}
                </div>
                <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted">
                  {selected
                    ? "Pick another day on the calendar, or log what you did that day."
                    : "Everything you build or learn shows up here, grouped by day. Log your first contribution to start a streak."}
                </p>
                <button className="btn-primary mt-4" onClick={() => document.getElementById("log-input")?.focus()}>
                  <PenLineIcon size={13} /> Log a contribution
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {[...byDay].map(([day, items]) => (
                  <div key={day}>
                    <div className="mb-2 flex items-baseline gap-2 text-xs">
                      <span className="font-medium">{formatDay(day)}</span>
                      <span className="text-faint">{items.length} contribution{items.length === 1 ? "" : "s"}</span>
                    </div>
                    <ul className="panel overflow-hidden">
                      {items.map((c, i) => {
                        const href = contributionHref(c);
                        return (
                          <li key={c.id} className={`group flex h-10 items-center gap-3 px-3 text-[13px] ${i ? "border-t border-line" : ""}`}>
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-panel-2 text-muted">{TYPE_ICON[c.type]}</span>
                            {href ? (
                              <Link href={href} className="min-w-0 flex-1 truncate hover:text-accent">
                                {c.message}
                              </Link>
                            ) : (
                              <span className="min-w-0 flex-1 truncate">{c.message}</span>
                            )}
                            <span className="font-mono text-[11px] text-faint">
                              {new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                            <button
                              className="text-faint opacity-0 transition-opacity hover:text-err group-hover:opacity-100"
                              onClick={() => confirm("Delete this contribution?") && deleteContribution(c.id)}
                              aria-label="Delete contribution"
                            >
                              <XIcon size={13} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          <aside className="flex flex-col gap-4">
            <section id="log" className="panel p-4">
              <h2 className="section-title mb-1">Log a contribution</h2>
              <p className="mb-3 text-xs text-muted">Forgot to log a day? Pick the date.</p>
              <QuickLog allowDate id="log-input" />
            </section>
            <section className="panel p-4">
              <h2 className="section-title mb-3">What counts</h2>
              <ul className="flex flex-col gap-2.5 text-[13px]">
                {COUNTS.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-2.5 text-muted">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-panel-2 text-fg">
                      <Icon size={14} />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent">
                <FlameIcon size={13} /> One contribution a day keeps your streak alive.
              </div>
            </section>
          </aside>
        </div>
      </PageBody>
    </>
  );
}
