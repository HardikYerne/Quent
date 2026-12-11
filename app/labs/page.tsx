import Link from "next/link";
import { TechIcon } from "@/components/icons";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { PipelineLab } from "@/components/PipelineLab";
import { TECHNOLOGIES } from "@/lib/technologies";

export const metadata = { title: "Labs" };

export default function LabsPage() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Labs" }]} />
      <PageBody>
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight">Labs</h1>
          <p className="mt-1 text-[13px] text-muted">Simulations that show how systems behave inside.</p>
        </div>
        <h2 className="section-title mb-3">CI/CD · Pipeline execution</h2>
        <PipelineLab />
        <h2 className="section-title mb-3 mt-10">Coming next</h2>
        <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {TECHNOLOGIES.filter((t) => !t.labReady).map((t) => (
            <Link key={t.slug} href={`/${t.slug}`} className="flex items-center gap-3 bg-panel p-4 text-[13px] transition-colors hover:bg-hover">
              <TechIcon slug={t.slug} className="text-muted" />
              <span>
                <span className="block font-medium">{t.lab}</span>
                <span className="text-xs text-muted">{t.name}</span>
              </span>
            </Link>
          ))}
        </div>
      </PageBody>
    </>
  );
}
