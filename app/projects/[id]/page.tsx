"use client";

import { LinkIcon, MapIcon, PencilIcon, PlusIcon, Trash2Icon, WorkflowIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { KindIcon, Progress, StatusIcon, TechIcon } from "@/components/icons";
import { DeployCard, GithubCard, GithubIcon, ProjectCover, VideoPlayer } from "@/components/media";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { WorkflowThumb } from "@/components/WorkflowThumb";
import { dateKey, formatDay, timeAgo } from "@/lib/dates";
import { hostname, youtubeId } from "@/lib/media";
import { deleteEntry, KINDS, STATUSES, updateEntry, useData, useDataLoaded, useHydrated, type EntryStatus } from "@/lib/store";
import { techHref, techName } from "@/lib/technologies";
import { openDialog } from "@/lib/ui";

function AddLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong p-4 text-[13px] text-muted transition-colors hover:border-accent hover:text-fg"
    >
      {children}
    </button>
  );
}

export default function EntryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const hydrated = useHydrated();
  const loaded = useDataLoaded();
  const { entries, contributions, workflows, roadmaps } = useData();
  const entry = entries.find((e) => e.id === id);

  if (!hydrated || (!entry && !loaded)) return <PageHeader crumbs={[{ label: "Work", href: "/projects" }]} />;
  if (!entry)
    return (
      <>
        <PageHeader crumbs={[{ label: "Work", href: "/projects" }, { label: "Not found" }]} />
        <PageBody>
          <p className="text-muted">
            This item doesn&apos;t exist or was deleted.{" "}
            <Link href="/projects" className="text-accent">
              Back to work
            </Link>
          </p>
        </PageBody>
      </>
    );

  const history = contributions.filter((c) => c.entryId === entry.id);
  const wfs = workflows.filter((w) => w.entryId === entry.id);
  const rms = roadmaps.filter((r) => r.entryId === entry.id);
  const hasVideo = !!youtubeId(entry.videoUrl);
  const edit = () => openDialog({ type: "entry", entry });

  function remove() {
    if (!entry || !confirm(`Delete “${entry.title}”? Contribution history is kept.`)) return;
    deleteEntry(entry.id);
    router.push("/projects");
  }

  return (
    <>
      <PageHeader crumbs={[{ label: "Work", href: "/projects" }, { label: entry.title }]}>
        <button className="btn" onClick={edit}>
          <PencilIcon size={13} /> Edit
        </button>
        <button className="icon-btn" onClick={remove} title="Delete">
          <Trash2Icon size={14} />
        </button>
      </PageHeader>

      <PageBody>
        <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Link href={techHref(entry.tech)} className="flex items-center gap-1.5 font-medium text-accent hover:underline">
                <TechIcon slug={entry.tech} size={13} /> {techName(entry.tech)}
              </Link>
              <span className="text-faint">·</span>
              <span className="flex items-center gap-1.5">
                <KindIcon kind={entry.kind} size={13} /> {KINDS[entry.kind]}
              </span>
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">{entry.title}</h1>
            {entry.description && <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-muted">{entry.description}</p>}

            {/* Main media: the video if there is one, otherwise the main image */}
            <div className="mt-6">
              {hasVideo ? (
                <VideoPlayer url={entry.videoUrl} title={entry.title} />
              ) : (
                <button onClick={edit} className="group relative block w-full text-left" title="Change image">
                  <ProjectCover entry={entry} className="aspect-[16/8]" />
                  {!entry.cover && (
                    <span className="absolute bottom-3 right-3 rounded-lg border border-line bg-panel/90 px-2.5 py-1 text-xs text-muted opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
                      Add an image or video
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Source & deployment */}
            <section className="mt-6">
              {entry.repoUrl || entry.deployUrl ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {entry.repoUrl ? (
                    <GithubCard url={entry.repoUrl} />
                  ) : (
                    <AddLink onClick={edit}>
                      <GithubIcon size={14} /> Add GitHub repo
                    </AddLink>
                  )}
                  {entry.deployUrl ? (
                    <DeployCard url={entry.deployUrl} />
                  ) : (
                    <AddLink onClick={edit}>
                      <PlusIcon size={14} /> Add deploy link
                    </AddLink>
                  )}
                </div>
              ) : (
                <AddLink onClick={edit}>
                  <GithubIcon size={14} /> Add GitHub repo, deploy link or video
                </AddLink>
              )}
              {entry.demoUrl && (
                <a href={entry.demoUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-fg">
                  <LinkIcon size={13} /> {hostname(entry.demoUrl)}
                </a>
              )}
            </section>

            <section className="mt-10">
              <h2 className="section-title mb-2">Notes</h2>
              {entry.content ? (
                <div className="whitespace-pre-wrap rounded-xl border border-line bg-panel p-4 font-mono text-[12.5px] leading-relaxed">
                  {entry.content}
                </div>
              ) : (
                <button
                  className="w-full rounded-xl border border-dashed border-line-strong p-4 text-left text-[13px] text-muted hover:text-fg"
                  onClick={edit}
                >
                  Add problem statement, steps, commands and learnings…
                </button>
              )}
            </section>

            <section className="mt-10">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="section-title">Workflows</h2>
                <button className="btn-ghost h-7 text-xs" onClick={() => openDialog({ type: "workflow", entryId: entry.id })}>
                  <PlusIcon size={13} /> Add workflow
                </button>
              </div>
              {wfs.length === 0 ? (
                <p className="text-[13px] text-faint">Map this project&apos;s pipeline or process as a workflow.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {wfs.map((w) => (
                    <Link key={w.id} href={`/workflows/${w.id}`} className="group overflow-hidden rounded-xl border border-line bg-panel hover:border-line-strong">
                      <div className="h-24 border-b border-line bg-bg">
                        <WorkflowThumb workflow={w} />
                      </div>
                      <div className="flex items-center gap-2 px-3 py-2 text-[13px]">
                        <WorkflowIcon size={13} className="text-muted" />
                        <span className="truncate font-medium group-hover:text-accent">{w.title}</span>
                        <span className="ml-auto text-xs text-faint">{w.nodes.length} nodes</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="mt-10">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="section-title">Roadmaps</h2>
                <button className="btn-ghost h-7 text-xs" onClick={() => openDialog({ type: "roadmap", entryId: entry.id })}>
                  <PlusIcon size={13} /> Add roadmap
                </button>
              </div>
              {rms.length === 0 ? (
                <p className="text-[13px] text-faint">Break this project into phases and track progress.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {rms.map((r) => {
                    const done = r.items.filter((i) => i.done).length;
                    return (
                      <Link
                        key={r.id}
                        href={`/roadmaps/${r.id}`}
                        className="flex items-center gap-3 rounded-xl border border-line bg-panel px-3 py-2.5 text-[13px] hover:border-line-strong"
                      >
                        <MapIcon size={13} className="text-muted" />
                        <span className="flex-1 truncate font-medium">{r.title}</span>
                        <Progress value={r.items.length ? done / r.items.length : 0} className="w-32" />
                        <span className="w-12 text-right font-mono text-xs text-muted">
                          {done}/{r.items.length}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="mt-10">
              <h2 className="section-title mb-3">Activity</h2>
              <ol className="relative ml-1.5 border-l border-line">
                {history.map((c) => (
                  <li key={c.id} className="relative pb-3 pl-5 text-[13px]">
                    <span className="absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full border border-line-strong bg-panel" />
                    <span>{c.message}</span>
                    <span className="ml-2 text-xs text-faint">{formatDay(c.date)}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="lg:sticky lg:top-4 lg:self-start">
            <dl className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5 text-[13px]">
              <div>
                <dt className="label">Status</dt>
                <dd className="flex items-center gap-2">
                  <StatusIcon status={entry.status} />
                  <select
                    className="input h-7 flex-1"
                    value={entry.status}
                    onChange={(e) => updateEntry(entry.id, { status: e.target.value as EntryStatus })}
                  >
                    {(Object.keys(STATUSES) as EntryStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUSES[s]}
                      </option>
                    ))}
                  </select>
                </dd>
              </div>
              <div>
                <dt className="label">Technology</dt>
                <dd>
                  <Link href={techHref(entry.tech)} className="flex items-center gap-2 hover:text-accent">
                    <TechIcon slug={entry.tech} size={14} /> {techName(entry.tech)}
                  </Link>
                </dd>
              </div>
              {entry.tags.length > 0 && (
                <div>
                  <dt className="label">Tags</dt>
                  <dd className="flex flex-wrap gap-1">
                    {entry.tags.map((t) => (
                      <span key={t} className="badge">
                        {t}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              <div className="border-t border-line pt-4 text-xs text-muted">
                Created {formatDay(dateKey(new Date(entry.createdAt)))}
                <br />
                Updated {timeAgo(entry.updatedAt)}
              </div>
            </dl>
          </aside>
        </div>
      </PageBody>
    </>
  );
}
