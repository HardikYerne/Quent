"use client";

import { useData, type Entry } from "@/lib/store";
import { streakStats } from "@/lib/streak";
import { CATEGORIES, ALL_TECH } from "@/lib/catalog";
import { TECHNOLOGIES, type Technology } from "@/lib/technologies";

/**
 * Preview "screenshots" shown in the navigation popups — a solid product card on a tinted
 * backdrop (stat tiles + list rows), filled with the user's real data where there is some.
 */

export type ArtKind = "work" | "workflows" | "roadmaps" | "library" | "labs" | "code" | "assistant";

type Tone = "ok" | "warn" | "err" | "accent" | "blue" | "muted";
const TONE: Record<Tone, string> = {
  ok: "var(--ok)",
  warn: "var(--warn)",
  err: "var(--err)",
  accent: "var(--accent-ink)",
  blue: "var(--day-blue)",
  muted: "var(--muted)",
};
/** Opaque tint of a tone over the panel colour (no transparency). */
const tint = (t: Tone, pct = 12) => `color-mix(in srgb, ${TONE[t]} ${pct}%, var(--panel))`;

type Stat = { label: string; value: string; sub: string; tone: Tone };
type Row = { text: string; pill: string; tone: Tone };

function Shot({
  path,
  badge,
  title,
  subtitle,
  stats,
  rowsLabel,
  rows,
}: {
  path: string;
  badge: { text: string; tone: Tone };
  title: string;
  subtitle: string;
  stats: Stat[];
  rowsLabel: string;
  rows: Row[];
}) {
  return (
    <div className="flex h-full w-full items-start justify-center overflow-hidden bg-panel-2 px-4 pt-4">
      <div className="art-float w-full rounded-t-xl border border-b-0 border-line-strong bg-panel px-4 pt-3 pb-4 shadow-pop">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[11px] text-muted">{path}</span>
          <span
            className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-semibold"
            style={{ fontSize: 9.5, background: tint(badge.tone, 14), color: TONE[badge.tone] }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: TONE[badge.tone] }} />
            {badge.text}
          </span>
        </div>
        <div className="mt-1.5 truncate text-[18px] font-bold leading-tight tracking-tight text-fg">{title}</div>
        <div className="truncate text-[10.5px] text-muted">{subtitle}</div>

        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-lg border border-line bg-panel-2 px-2 py-1.5">
              <div className="truncate text-[7.5px] font-semibold uppercase tracking-wider text-faint">{s.label}</div>
              <div className="font-bold leading-tight" style={{ fontSize: 19, color: TONE[s.tone] }}>
                {s.value}
              </div>
              <div className="truncate text-muted" style={{ fontSize: 8.5 }}>{s.sub}</div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 8.5 }} className="mt-3 font-semibold uppercase tracking-wider text-faint">{rowsLabel}</div>
        <div className="mt-1.5 flex flex-col gap-1.5">
          {rows.slice(0, 3).map((r, i) => (
            <div key={i} className="flex items-center gap-2 rounded-lg border border-line bg-panel px-2 py-1.5">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: TONE[r.tone] }} />
              <span className="min-w-0 flex-1 truncate text-[10.5px] text-fg">{r.text}</span>
              <span
                className="shrink-0 rounded-full border px-2 text-[9px] font-semibold"
                style={{ paddingBlock: 1, borderColor: TONE[r.tone], color: TONE[r.tone], background: tint(r.tone, 8) }}
              >
                {r.pill}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const STATUS_ROW: Record<Entry["status"], { pill: string; tone: Tone }> = {
  done: { pill: "Done", tone: "ok" },
  "in-progress": { pill: "In progress", tone: "warn" },
  planned: { pill: "Planned", tone: "muted" },
};
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function Work() {
  const { entries, contributions } = useData();
  const s = streakStats(contributions);
  const count = (k: Entry["kind"]) => entries.filter((e) => e.kind === k).length;
  const done = entries.filter((e) => e.status === "done").length;
  const recent = [...entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const rows: Row[] = recent.length
    ? recent.map((e) => ({ text: e.title, ...STATUS_ROW[e.status] }))
    : [
        { text: "Add your first project", pill: "Start", tone: "accent" },
        { text: "Log a mini project", pill: "Planned", tone: "muted" },
        { text: "Write up a topic you learned", pill: "Planned", tone: "muted" },
      ];
  return (
    <Shot
      path="/work"
      badge={{ text: s.current ? `Streak: ${s.current} day${s.current > 1 ? "s" : ""}` : "Start a streak", tone: s.current ? "ok" : "warn" }}
      title="Your work, at a glance"
      subtitle="Projects, mini projects and topics in one place."
      stats={[
        { label: "Projects", value: String(count("project")), sub: "full builds", tone: "accent" },
        { label: "Mini", value: String(count("mini-project")), sub: "small builds", tone: "blue" },
        { label: "Topics", value: String(count("topic")), sub: "studied", tone: "warn" },
        { label: "Done", value: `${pct(done, entries.length)}%`, sub: `${done} of ${entries.length}`, tone: "ok" },
      ]}
      rowsLabel="Recently updated"
      rows={rows}
    />
  );
}

function Workflows() {
  const { workflows } = useData();
  const wf = [...workflows].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const nodes = wf?.nodes ?? [];
  const typeRow: Record<string, { pill: string; tone: Tone }> = {
    trigger: { pill: "Trigger", tone: "accent" },
    step: { pill: "Step", tone: "blue" },
    check: { pill: "Check", tone: "warn" },
    deploy: { pill: "Deploy", tone: "ok" },
    note: { pill: "Note", tone: "muted" },
  };
  return (
    <Shot
      path="/workflows"
      badge={{ text: wf ? "Pipeline: Ready" : "Template ready", tone: "ok" }}
      title={wf?.title ?? "CI/CD pipeline"}
      subtitle="Drag steps, connect them, then press Run."
      stats={[
        { label: "Workflows", value: String(workflows.length), sub: "saved", tone: "accent" },
        { label: "Steps", value: String(wf ? nodes.length : 6), sub: "in this flow", tone: "blue" },
        { label: "Links", value: String(wf ? wf.edges.length : 5), sub: "connections", tone: "warn" },
        { label: "Deploys", value: String(wf ? nodes.filter((n) => n.type === "deploy").length : 1), sub: "targets", tone: "ok" },
      ]}
      rowsLabel="Pipeline steps"
      rows={
        nodes.length
          ? nodes.map((n) => ({ text: n.label, ...(typeRow[n.type] ?? typeRow.step) }))
          : [
              { text: "Push to main", pill: "Trigger", tone: "accent" },
              { text: "Run unit tests", pill: "Check", tone: "warn" },
              { text: "Deploy to production", pill: "Deploy", tone: "ok" },
            ]
      }
    />
  );
}

function Roadmaps() {
  const { roadmaps } = useData();
  const rm = [...roadmaps].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const items = rm?.items ?? [];
  const done = items.filter((i) => i.done).length;
  const rows: Row[] = rm
    ? rm.phases.map((p) => {
        const its = items.filter((i) => i.phaseId === p.id);
        const d = its.filter((i) => i.done).length;
        const tone: Tone = its.length && d === its.length ? "ok" : d ? "warn" : "muted";
        return { text: p.title, pill: `${d}/${its.length}`, tone };
      })
    : [
        { text: "Phase 1 — Foundations", pill: "Done", tone: "ok" },
        { text: "Phase 2 — Build projects", pill: "In progress", tone: "warn" },
        { text: "Phase 3 — Ship & deploy", pill: "Next", tone: "muted" },
      ];
  return (
    <Shot
      path="/roadmaps"
      badge={{ text: rm ? `${pct(done, items.length)}% complete` : "Plan ahead", tone: rm && done === items.length && items.length ? "ok" : "accent" }}
      title={rm?.title ?? "Learning roadmap"}
      subtitle="Phases and checklists — every tick counts."
      stats={[
        { label: "Roadmaps", value: String(roadmaps.length), sub: "saved", tone: "accent" },
        { label: "Phases", value: String(rm ? rm.phases.length : 8), sub: "stages", tone: "blue" },
        { label: "Items", value: String(rm ? items.length : 40), sub: "to learn", tone: "warn" },
        { label: "Done", value: `${pct(done, items.length)}%`, sub: `${done} checked`, tone: "ok" },
      ]}
      rowsLabel="Phases"
      rows={rows}
    />
  );
}

function Library() {
  const { entries } = useData();
  const used = new Set(entries.map((e) => e.tech)).size;
  const top = [...CATEGORIES].sort((a, b) => b.items.length - a.items.length);
  const tones: Tone[] = ["accent", "blue", "ok"];
  return (
    <Shot
      path="/technologies"
      badge={{ text: `${ALL_TECH.length} technologies`, tone: "accent" }}
      title="Library"
      subtitle="Pick any technology and build a project on it."
      stats={[
        { label: "Techs", value: String(ALL_TECH.length), sub: "in catalog", tone: "accent" },
        { label: "Categories", value: String(CATEGORIES.length), sub: "groups", tone: "blue" },
        { label: "Spaces", value: String(TECHNOLOGIES.length), sub: "guided", tone: "warn" },
        { label: "Yours", value: String(used), sub: "techs used", tone: "ok" },
      ]}
      rowsLabel="Biggest categories"
      rows={top.map((c, i) => ({ text: c.name, pill: `${c.items.length} techs`, tone: tones[i % 3] }))}
    />
  );
}

function Labs() {
  return (
    <Shot
      path="/labs/cicd"
      badge={{ text: "Run: in progress", tone: "warn" }}
      title="Pipeline simulator"
      subtitle="Watch a build move through every stage."
      stats={[
        { label: "Stages", value: "4", sub: "in pipeline", tone: "accent" },
        { label: "Passed", value: "3", sub: "green", tone: "ok" },
        { label: "Running", value: "1", sub: "deploy", tone: "warn" },
        { label: "Time", value: "42s", sub: "so far", tone: "blue" },
      ]}
      rowsLabel="Stages"
      rows={[
        { text: "Build — npm ci && npm run build", pill: "Passed", tone: "ok" },
        { text: "Test — 148 tests", pill: "Passed", tone: "ok" },
        { text: "Deploy — production", pill: "Running", tone: "warn" },
      ]}
    />
  );
}

function Code() {
  return (
    <Shot
      path="/code/portfolio-site"
      badge={{ text: "Live · 3 editing", tone: "ok" }}
      title="Code rooms"
      subtitle="Write code together, see every cursor, run it instantly."
      stats={[
        { label: "Files", value: "3", sub: "html · css · js", tone: "accent" },
        { label: "Online", value: "3", sub: "editing now", tone: "ok" },
        { label: "Preview", value: "Live", sub: "auto-run", tone: "blue" },
        { label: "Export", value: ".zip", sub: "VS Code", tone: "muted" },
      ]}
      rowsLabel="Files"
      rows={[
        { text: "index.html", pill: "Ana typing", tone: "accent" },
        { text: "style.css", pill: "Synced", tone: "ok" },
        { text: "script.js", pill: "Synced", tone: "ok" },
      ]}
    />
  );
}

function Assistant() {
  return (
    <Shot
      path="/assistant"
      badge={{ text: "Asks before acting", tone: "accent" }}
      title="Your AI assistant"
      subtitle="Knows your work, takes notes in meetings, drafts plans."
      stats={[
        { label: "Reads", value: "Yours", sub: "only", tone: "accent" },
        { label: "Actions", value: "You", sub: "approve", tone: "ok" },
        { label: "Secret chats", value: "Never", sub: "read", tone: "warn" },
        { label: "Log", value: "Full", sub: "audit trail", tone: "blue" },
      ]}
      rowsLabel="Try asking"
      rows={[
        { text: "What should I study this week?", pill: "Plan", tone: "accent" },
        { text: "Summarize yesterday's meeting", pill: "Notes", tone: "blue" },
        { text: "Turn my notes into a roadmap", pill: "Approve", tone: "ok" },
      ]}
    />
  );
}

export function NavArt({ kind }: { kind: ArtKind }) {
  const Art = { work: Work, workflows: Workflows, roadmaps: Roadmaps, library: Library, labs: Labs, code: Code, assistant: Assistant }[kind];
  return <Art />;
}

/** Preview for one learning space, with the user's work on it. */
export function TechArt({ tech }: { tech: Technology }) {
  const { entries } = useData();
  const mine = entries.filter((e) => e.tech === tech.slug);
  const done = mine.filter((e) => e.status === "done").length;
  const titles = new Set(mine.map((e) => e.title.toLowerCase()));
  return (
    <Shot
      path={`/${tech.slug}`}
      badge={tech.labReady ? { text: "Lab: Ready", tone: "ok" } : { text: tech.category, tone: "accent" }}
      title={tech.name}
      subtitle={tech.summary}
      stats={[
        { label: "Topics", value: String(tech.topics.length), sub: "to cover", tone: "accent" },
        { label: "Modules", value: String(tech.modules?.length ?? 0), sub: "lessons", tone: "blue" },
        { label: "Your work", value: String(mine.length), sub: "entries", tone: "warn" },
        { label: "Done", value: String(done), sub: "finished", tone: "ok" },
      ]}
      rowsLabel="Topics"
      rows={tech.topics.map((t, i) =>
        titles.has(t.toLowerCase())
          ? { text: t, pill: "Covered", tone: "ok" as Tone }
          : { text: t, pill: i === 0 ? "Start here" : "To learn", tone: (i === 0 ? "accent" : "muted") as Tone },
      )}
    />
  );
}
