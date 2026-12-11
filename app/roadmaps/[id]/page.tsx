"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { RoadmapBoard } from "@/components/RoadmapBoard";
import { useData, useDataLoaded, useHydrated } from "@/lib/store";

export default function RoadmapPage() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const loaded = useDataLoaded();
  const { roadmaps } = useData();
  const rm = roadmaps.find((r) => r.id === id);

  if (!hydrated || (!rm && !loaded)) return <PageHeader crumbs={[{ label: "Roadmaps", href: "/roadmaps" }]} />;
  if (!rm)
    return (
      <>
        <PageHeader crumbs={[{ label: "Roadmaps", href: "/roadmaps" }, { label: "Not found" }]} />
        <PageBody>
          <p className="text-muted">This roadmap doesn&apos;t exist. <Link href="/roadmaps" className="text-accent">Back to roadmaps</Link></p>
        </PageBody>
      </>
    );
  return <RoadmapBoard key={rm.id} roadmap={rm} />;
}
