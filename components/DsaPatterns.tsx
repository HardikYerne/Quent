"use client";

import { CheckIcon, ChevronDownIcon, ExternalLinkIcon, SearchIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { DSA_PATTERNS, DSA_PROBLEM_COUNT, type Difficulty } from "@/lib/dsa";
import { Progress } from "./icons";

const KEY = "quant:dsa-solved";
const DIFFS: Difficulty[] = ["Easy", "Medium", "Hard"];
const DIFF_CLASS: Record<Difficulty, string> = { Easy: "text-ok", Medium: "text-warn", Hard: "text-err" };

/** Solved problem numbers, kept in this browser. */
function useSolved() {
  const [solved, setSolved] = useState<Set<number>>(new Set());
  useEffect(() => {
    try {
      setSolved(new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]") as number[]));
    } catch {}
  }, []);
  const toggle = (id: number) =>
    setSolved((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      localStorage.setItem(KEY, JSON.stringify([...next]));
      return next;
    });
  return { solved, toggle };
}

export function DsaPatterns() {
  const { solved, toggle } = useSolved();
  const [q, setQ] = useState("");
  const [diff, setDiff] = useState<Difficulty | "All">("All");
  const [open, setOpen] = useState<Set<string>>(new Set([DSA_PATTERNS[0].slug]));
  const query = q.trim().toLowerCase();
  const filtering = query !== "" || diff !== "All";

  const patterns = DSA_PATTERNS.map((p, i) => ({
    ...p,
    index: i + 1,
    shown: p.problems.filter(
      (x) =>
        (diff === "All" || x.difficulty === diff) &&
        (!query || p.name.toLowerCase().includes(query) || x.title.toLowerCase().includes(query) || String(x.id) === query),
    ),
  })).filter((p) => !filtering || p.shown.length > 0);

  const totalSolved = new Set(DSA_PATTERNS.flatMap((p) => p.problems.map((x) => x.id)).filter((id) => solved.has(id))).size;
  const toggleOpen = (slug: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(slug)) next.add(slug);
      return next;
    });

  return (
    <>
      <div className="rounded-2xl border border-line bg-panel p-4">
        <div className="flex items-baseline justify-between text-[13px]">
          <span className="font-semibold">Your progress</span>
          <span className="text-muted">
            {totalSolved} / {DSA_PROBLEM_COUNT} solved
          </span>
        </div>
        <Progress value={totalSolved / DSA_PROBLEM_COUNT} className="mt-2" />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <SearchIcon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            className="input h-10 rounded-xl pl-9"
            placeholder="Search a pattern, problem title or number…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button className="icon-btn absolute right-2 top-1/2 -translate-y-1/2" onClick={() => setQ("")} aria-label="Clear">
              <XIcon size={14} />
            </button>
          )}
        </div>
        <div className="flex gap-1.5">
          {(["All", ...DIFFS] as const).map((d) => (
            <button key={d} onClick={() => setDiff(d)} className={`btn h-10 rounded-xl ${diff === d ? "border-accent text-accent" : ""}`}>
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {patterns.map((p) => {
          const done = p.problems.filter((x) => solved.has(x.id)).length;
          const isOpen = filtering || open.has(p.slug);
          return (
            <section key={p.slug} id={p.slug} className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-panel">
              <button onClick={() => toggleOpen(p.slug)} className="flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-hover">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-[13px] font-bold text-accent">
                  {p.index}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted">{p.when}</span>
                </span>
                <span className="hidden w-32 shrink-0 sm:block">
                  <span className="block text-right text-[11.5px] text-muted">
                    {done} / {p.problems.length}
                  </span>
                  <Progress value={done / p.problems.length} className="mt-1" />
                </span>
                <ChevronDownIcon size={16} className={`shrink-0 text-faint transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <ol className="border-t border-line">
                  {p.shown.map((x, i) => {
                    const isDone = solved.has(x.id);
                    return (
                      <li key={x.id} className={`flex h-11 items-center gap-3 px-4 text-[13px] ${i ? "border-t border-line" : ""}`}>
                        <button
                          onClick={() => toggle(x.id)}
                          aria-label={isDone ? `Mark ${x.title} as not solved` : `Mark ${x.title} as solved`}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            isDone ? "border-accent bg-accent text-accent-fg" : "border-line-strong hover:border-accent"
                          }`}
                        >
                          {isDone && <CheckIcon size={13} strokeWidth={3} />}
                        </button>
                        <span className="w-12 shrink-0 text-faint tabular-nums">{x.id}.</span>
                        <a
                          href={x.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`group flex min-w-0 flex-1 items-center gap-1.5 hover:text-accent ${isDone ? "text-muted line-through" : "font-medium"}`}
                        >
                          <span className="truncate">{x.title}</span>
                          <ExternalLinkIcon size={12} className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                        </a>
                        <span className={`w-16 shrink-0 text-right text-xs font-medium ${DIFF_CLASS[x.difficulty]}`}>{x.difficulty}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          );
        })}
        {patterns.length === 0 && <div className="py-12 text-center text-[13px] text-muted">No problems match these filters.</div>}
      </div>
    </>
  );
}
