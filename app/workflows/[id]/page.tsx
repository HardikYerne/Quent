"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { WorkflowEditor } from "@/components/WorkflowEditor";
import { useData, useDataLoaded, useHydrated } from "@/lib/store";

export default function WorkflowPage() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const loaded = useDataLoaded();
  const { workflows } = useData();
  const wf = workflows.find((w) => w.id === id);

  if (!hydrated || (!wf && !loaded)) return <PageHeader crumbs={[{ label: "Workflows", href: "/workflows" }]} />;
  if (!wf)
    return (
      <>
        <PageHeader crumbs={[{ label: "Workflows", href: "/workflows" }, { label: "Not found" }]} />
        <PageBody>
          <p className="text-muted">This workflow doesn&apos;t exist. <Link href="/workflows" className="text-accent">Back to workflows</Link></p>
        </PageBody>
      </>
    );
  return <WorkflowEditor key={wf.id} workflow={wf} />;
}
