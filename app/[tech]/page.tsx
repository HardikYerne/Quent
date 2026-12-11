import { notFound } from "next/navigation";
import { FavoriteButton } from "@/components/FavoriteButton";
import { TechIcon } from "@/components/icons";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { PipelineLab } from "@/components/PipelineLab";
import { TechWork } from "@/components/TechWork";
import { getTech, TECHNOLOGIES } from "@/lib/technologies";

export const dynamicParams = false;

export function generateStaticParams() {
  return TECHNOLOGIES.map((t) => ({ tech: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ tech: string }> }) {
  return { title: getTech((await params).tech)?.name ?? "Technology" };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="section-title mb-3">{title}</h2>
      {children}
    </section>
  );
}

export default async function TechPage({ params }: { params: Promise<{ tech: string }> }) {
  const tech = getTech((await params).tech);
  if (!tech) notFound();

  return (
    <>
      <PageHeader crumbs={[{ label: "Library", href: "/technologies" }, { label: tech.name }]} />
      <PageBody>
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-panel text-accent">
            <TechIcon slug={tech.slug} size={22} />
          </span>
          <div>
            <div className="text-xs text-muted">{tech.category}</div>
            <h1 className="text-2xl font-semibold tracking-tight">{tech.name}</h1>
            <p className="mt-1 text-[14px] text-muted">{tech.summary}</p>
            <FavoriteButton slug={tech.slug} variant="button" className="mt-3" />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tech.topics.map((tp) => (
                <span key={tp} className="badge">
                  {tp}
                </span>
              ))}
            </div>
          </div>
        </div>

        <Section title="Learning path">
          {tech.modules ? (
            <ol className="panel overflow-hidden">
              {tech.modules.map((m, i) => (
                <li key={m.title} className={`flex gap-4 p-4 ${i ? "border-t border-line" : ""}`}>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong font-mono text-[11px] text-muted">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-[13px] font-medium">{m.title.replace(/^\d+\.\s*/, "")}</h3>
                    <ul className="mt-1.5 grid gap-x-6 gap-y-1 text-[13px] text-muted sm:grid-cols-2">
                      {m.concepts.map((c) => (
                        <li key={c} className="flex gap-2">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-faint" />
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-lg border border-dashed border-line-strong p-4 text-[13px] text-muted">
              The structured path for {tech.name} is planned. Add the topics you are studying below — they become your own path.
            </p>
          )}
        </Section>

        <Section title={`Lab · ${tech.lab}`}>
          {tech.slug === "cicd" ? (
            <PipelineLab />
          ) : (
            <p className="rounded-lg border border-dashed border-line-strong p-4 text-[13px] text-muted">Coming in a later phase.</p>
          )}
        </Section>

        {tech.code && (
          <Section title="Source code">
            <div className="panel overflow-hidden">
              <div className="flex h-9 items-center border-b border-line bg-panel-2 px-4 font-mono text-xs text-muted">{tech.code.file}</div>
              <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed">{tech.code.body}</pre>
            </div>
          </Section>
        )}

        <Section title={`My ${tech.name} work`}>
          <TechWork slug={tech.slug} />
        </Section>
      </PageBody>
    </>
  );
}
