"use client";

import { MapIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Progress } from "@/components/icons";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { timeAgo } from "@/lib/dates";
import { createRoadmap, useData, useHydrated } from "@/lib/store";
import { ROADMAP_TEMPLATES } from "@/lib/templates";
import { openDialog } from "@/lib/ui";

export default function RoadmapsPage() {
  const { roadmaps, entries } = useData();
  const hydrated = useHydrated();
  const router = useRouter();

  function quickStart(templateId: string) {
    const t = ROADMAP_TEMPLATES.find((x) => x.id === templateId)!;
    const rm = createRoadmap({ title: t.name, description: t.description, ...t.build() });
    router.push(`/roadmaps/${rm.id}`);
  }

  return (
    <>
      <PageHeader crumbs={[{ label: "Roadmaps" }]}>
        <button className="btn-primary" onClick={() => openDialog({ type: "roadmap" })}>
          <PlusIcon size={14} /> New roadmap
        </button>
      </PageHeader>
      <PageBody>
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight">Roadmaps</h1>
          <p className="mt-1 text-[13px] text-muted">Plan a project or a technology in phases. Every item you check off counts toward your streak.</p>
        </div>

        {hydrated && roadmaps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong p-6">
            <div className="flex items-center gap-2">
              <MapIcon size={16} className="text-faint" />
              <h2 className="text-[14px] font-semibold">Start with a template</h2>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {ROADMAP_TEMPLATES.map((t) => (
                <button key={t.id} onClick={() => quickStart(t.id)} className="rounded-lg border border-line bg-panel p-4 text-left transition-colors hover:border-accent">
                  <div className="text-[13px] font-medium">{t.name}</div>
                  <div className="mt-1 text-xs text-muted">{t.description}</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-panel">
            {roadmaps.map((r, i) => {
              const done = r.items.filter((x) => x.done).length;
              const pct = r.items.length ? done / r.items.length : 0;
              const current = r.phases.find((p) => r.items.some((x) => x.phaseId === p.id && !x.done));
              const linked = entries.find((e) => e.id === r.entryId);
              return (
                <Link
                  key={r.id}
                  href={`/roadmaps/${r.id}`}
                  className={`flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-hover sm:flex-row sm:items-center sm:gap-6 ${i > 0 ? "border-t border-line" : ""}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium">{r.title}</div>
                    <div className="mt-0.5 truncate text-xs text-muted">
                      {current ? `Now: ${current.title}` : r.items.length ? "All phases complete" : "No items yet"}
                      {linked ? ` · ${linked.title}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:w-64">
                    <Progress value={pct} className="flex-1" />
                    <span className="w-16 text-right font-mono text-xs text-muted">{done}/{r.items.length}</span>
                  </div>
                  <span className="hidden w-16 text-right text-xs text-faint sm:block">{timeAgo(r.updatedAt)}</span>
                </Link>
              );
            })}
          </div>
        )}
      </PageBody>
    </>
  );
}
