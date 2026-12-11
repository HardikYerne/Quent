"use client";

import { PlusIcon, WorkflowIcon } from "lucide-react";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { WorkflowThumb } from "@/components/WorkflowThumb";
import { timeAgo } from "@/lib/dates";
import { useData, useHydrated } from "@/lib/store";
import { openDialog } from "@/lib/ui";

export default function WorkflowsPage() {
  const { workflows, entries } = useData();
  const hydrated = useHydrated();

  return (
    <>
      <PageHeader crumbs={[{ label: "Workflows" }]}>
        <button className="btn-primary" onClick={() => openDialog({ type: "workflow" })}>
          <PlusIcon size={14} /> New workflow
        </button>
      </PageHeader>
      <PageBody>
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight">Workflows</h1>
          <p className="mt-1 text-[13px] text-muted">Map pipelines, processes and learning loops as connected steps — then run them to see the flow.</p>
        </div>

        {hydrated && workflows.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong px-6 py-16 text-center">
            <WorkflowIcon size={22} className="text-faint" />
            <h2 className="mt-3 text-[15px] font-semibold">No workflows yet</h2>
            <p className="mt-1 max-w-sm text-[13px] text-muted">Start from a CI/CD pipeline template or a blank canvas.</p>
            <button className="btn-primary mt-4" onClick={() => openDialog({ type: "workflow" })}>
              <PlusIcon size={14} /> New workflow
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workflows.map((w) => {
              const linked = entries.find((e) => e.id === w.entryId);
              return (
                <Link key={w.id} href={`/workflows/${w.id}`} className="group overflow-hidden rounded-xl border border-line bg-panel transition-colors hover:border-line-strong">
                  <div className="h-36 border-b border-line bg-bg">
                    <WorkflowThumb workflow={w} />
                  </div>
                  <div className="p-3.5">
                    <div className="truncate text-[13px] font-medium group-hover:text-accent">{w.title}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <span>{w.nodes.length} nodes</span>
                      <span className="text-faint">·</span>
                      <span>{timeAgo(w.updatedAt)}</span>
                      {linked && (
                        <>
                          <span className="text-faint">·</span>
                          <span className="truncate">{linked.title}</span>
                        </>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </PageBody>
    </>
  );
}
