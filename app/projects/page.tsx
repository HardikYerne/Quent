"use client";

import { FolderIcon, KanbanIcon, LayoutGridIcon, ListIcon, PlusIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EntryRow } from "@/components/EntryRow";
import { KindIcon, StatusIcon, TechIcon } from "@/components/icons";
import { ProjectCard } from "@/components/media";
import { TechPicker } from "@/components/TechPicker";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { KINDS, STATUSES, updateEntry, useData, useHydrated, type Entry, type EntryKind, type EntryStatus } from "@/lib/store";
import { techName } from "@/lib/technologies";
import { openDialog } from "@/lib/ui";

export default function WorkPage() {
  const { entries } = useData();
  const hydrated = useHydrated();
  const [view, setView] = useState<"cards" | "list" | "board">("cards");
  const [kind, setKind] = useState<EntryKind | "all">("all");
  const [tech, setTech] = useState("all");
  const [q, setQ] = useState("");

  const query = q.trim().toLowerCase();
  const shown = entries
    .filter((e) => kind === "all" || e.kind === kind)
    .filter((e) => tech === "all" || e.tech === tech)
    .filter((e) => !query || [e.title, e.description, e.content, ...e.tags].some((s) => s.toLowerCase().includes(query)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <>
      <PageHeader crumbs={[{ label: "Work" }]}>
        <div className="flex rounded-md border border-line p-0.5">
          {(
            [
              ["cards", LayoutGridIcon],
              ["list", ListIcon],
              ["board", KanbanIcon],
            ] as const
          ).map(([v, Icon]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              title={`${v} view`}
              className={`flex h-6 w-7 items-center justify-center rounded ${view === v ? "bg-hover text-fg" : "text-faint hover:text-fg"}`}
            >
              <Icon size={14} />
            </button>
          ))}
        </div>
        <button className="btn-primary" onClick={() => openDialog({ type: "entry", defaults: kind === "all" ? undefined : { kind } })}>
          <PlusIcon size={14} /> New
        </button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 lg:px-6">
        {(["all", ...Object.keys(KINDS)] as (EntryKind | "all")[]).map((k) => {
          const n = k === "all" ? entries.length : entries.filter((e) => e.kind === k).length;
          return (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] transition-colors ${
                kind === k ? "bg-hover font-medium text-fg" : "text-muted hover:text-fg"
              }`}
            >
              {k !== "all" && <KindIcon kind={k} size={13} />}
              {k === "all" ? "All" : `${KINDS[k]}s`}
              <span className="font-mono text-[11px] text-faint">{n}</span>
            </button>
          );
        })}
        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <SearchIcon size={13} className="absolute left-2.5 top-2.5 text-faint" />
            <input className="input h-8 w-48 pl-7" placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex items-center gap-1">
            <div className="w-48">
              <TechPicker value={tech === "all" ? "" : tech} onChange={setTech} placeholder="All technologies" />
            </div>
            {tech !== "all" && (
              <button className="btn-ghost h-8 text-xs" onClick={() => setTech("all")}>
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {hydrated && entries.length === 0 ? (
        <PageBody>
          <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong px-6 py-16 text-center">
            <FolderIcon size={22} className="text-faint" />
            <h2 className="mt-3 text-[15px] font-semibold">Add your first piece of work</h2>
            <p className="mt-1 max-w-sm text-[13px] text-muted">
              Projects, mini projects, topics you are studying, and notes. Each one can have its own workflow and roadmap.
            </p>
            <button className="btn-primary mt-4" onClick={() => openDialog({ type: "entry" })}>
              <PlusIcon size={14} /> New
            </button>
          </div>
        </PageBody>
      ) : view === "cards" ? (
        <PageBody className="pt-6">
          {shown.length === 0 && hydrated ? (
            <p className="py-10 text-center text-[13px] text-muted">Nothing matches these filters.</p>
          ) : (
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((e) => (
                <ProjectCard key={e.id} entry={e} />
              ))}
            </div>
          )}
        </PageBody>
      ) : view === "list" ? (
        <div>
          {shown.map((e, i) => (
            <EntryRow key={e.id} entry={e} first={i === 0} />
          ))}
          {shown.length === 0 && hydrated && <p className="px-6 py-10 text-center text-[13px] text-muted">Nothing matches these filters.</p>}
        </div>
      ) : (
        <StatusBoard entries={shown} />
      )}
    </>
  );
}

/** Kanban by status. Dragging a card to another column changes its status. */
function StatusBoard({ entries }: { entries: Entry[] }) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<EntryStatus | null>(null);

  return (
    <div className="grid min-h-0 flex-1 gap-3 p-4 md:grid-cols-3 lg:px-6">
      {(Object.keys(STATUSES) as EntryStatus[]).map((s) => {
        const col = entries.filter((e) => e.status === s);
        return (
          <section
            key={s}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(s);
            }}
            onDragLeave={() => setOver(null)}
            onDrop={() => {
              const moved = entries.find((x) => x.id === dragId);
              if (moved && moved.status !== s) updateEntry(moved.id, { status: s });
              setDragId(null);
              setOver(null);
            }}
            className={`flex flex-col rounded-xl border bg-panel-2 p-2 transition-colors ${over === s ? "border-accent/60" : "border-line"}`}
          >
            <header className="flex items-center gap-2 px-1.5 pb-2 pt-1 text-[13px] font-medium">
              <StatusIcon status={s} />
              {STATUSES[s]}
              <span className="font-mono text-[11px] text-faint">{col.length}</span>
            </header>
            <div className="flex flex-col gap-1.5">
              {col.map((e) => (
                <Link
                  key={e.id}
                  href={`/projects/${e.id}`}
                  draggable
                  onDragStart={() => setDragId(e.id)}
                  onDragEnd={() => setDragId(null)}
                  className={`rounded-lg border border-line bg-panel p-3 shadow-sm transition hover:border-line-strong ${dragId === e.id ? "opacity-40" : ""}`}
                >
                  <div className="text-[13px] font-medium leading-snug">{e.title}</div>
                  {e.description && <div className="mt-1 line-clamp-2 text-xs text-muted">{e.description}</div>}
                  <div className="mt-2.5 flex items-center gap-3 text-[11px] text-muted">
                    <span className="flex items-center gap-1">
                      <KindIcon kind={e.kind} size={12} />
                      {KINDS[e.kind]}
                    </span>
                    <span className="flex items-center gap-1">
                      <TechIcon slug={e.tech} size={12} />
                      {techName(e.tech)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
