"use client";

import { LinkIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusIcon, TechIcon } from "@/components/icons";
import { DeployCard, GithubCard, ProjectCover, VideoPlayer } from "@/components/media";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { Avatar } from "@/components/social";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { hostname, youtubeId } from "@/lib/media";
import { KINDS, STATUSES, type Entry } from "@/lib/store";
import { techHref, techName } from "@/lib/technologies";

type Owner = { id: string; username: string; name: string; image: string };

/** Read-only view of someone else's project. */
export default function PublicProjectPage() {
  const { username, id } = useParams<{ username: string; id: string }>();
  const [data, setData] = useState<{ user: Owner; entry: Entry } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ user: Owner; entry: Entry }>(`/api/users/${encodeURIComponent(username)}/entries/${encodeURIComponent(id)}`).then(setData, (e) => setError(e.message));
  }, [username, id]);

  const crumbs = [
    { label: "People", href: "/people" },
    { label: `@${username}`, href: `/u/${username}` },
  ];
  if (error)
    return (
      <>
        <PageHeader crumbs={[...crumbs, { label: "Not available" }]} />
        <PageBody>
          <div className="panel py-16 text-center text-[14px] text-muted">This project isn&apos;t available to you.</div>
        </PageBody>
      </>
    );
  if (!data)
    return (
      <>
        <PageHeader crumbs={crumbs} />
        <PageBody>
          <div className="panel aspect-[16/8] animate-pulse" />
        </PageBody>
      </>
    );

  const { entry: e, user } = data;
  return (
    <>
      <PageHeader crumbs={[...crumbs, { label: e.title }]} />
      <PageBody>
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[12.5px] text-muted">
              <TechIcon slug={e.tech} size={13} />
              <Link href={techHref(e.tech)} className="hover:text-fg">
                {techName(e.tech)}
              </Link>
              <span className="text-faint">·</span>
              {KINDS[e.kind]}
            </div>
            <h1 className="mt-1.5 text-[30px] font-bold leading-tight tracking-tight">{e.title}</h1>
            {e.description && <p className="mt-2 text-[15px] text-muted">{e.description}</p>}

            <div className="mt-6">
              {youtubeId(e.videoUrl) ? <VideoPlayer url={e.videoUrl} title={e.title} /> : <ProjectCover entry={e} className="aspect-[16/9]" />}
            </div>

            {(e.repoUrl || e.deployUrl) && (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {e.repoUrl && <GithubCard url={e.repoUrl} />}
                {e.deployUrl && <DeployCard url={e.deployUrl} />}
              </div>
            )}
            {e.demoUrl && (
              <a href={e.demoUrl} target="_blank" rel="noreferrer noopener" className="panel mt-3 flex items-center gap-2 px-4 py-3 text-[13.5px] hover:border-accent">
                <LinkIcon size={15} className="text-accent" /> {hostname(e.demoUrl)}
              </a>
            )}
            {e.content && (
              <section className="mt-8">
                <h2 className="section-title mb-2">Notes & learnings</h2>
                <div className="panel whitespace-pre-wrap p-5 font-mono text-[13px] leading-relaxed">{e.content}</div>
              </section>
            )}
          </div>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
            <Link href={`/u/${user.username}`} className="panel flex items-center gap-3 p-4 hover:border-accent">
              <Avatar user={user} size={42} />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold">{user.name}</span>
                <span className="block text-[12.5px] text-muted">@{user.username}</span>
              </span>
            </Link>
            <div className="panel flex flex-col gap-3 p-4 text-[13px]">
              <div className="flex items-center gap-2">
                <StatusIcon status={e.status} /> {STATUSES[e.status]}
              </div>
              {e.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {e.tags.map((t) => (
                    <span key={t} className="badge">
                      {t}
                    </span>
                  ))}
                </div>
              )}
              <div className="border-t border-line pt-3 text-[12px] text-muted">
                Created {formatDay(e.createdAt.slice(0, 10))}
              </div>
            </div>
          </aside>
        </div>
      </PageBody>
    </>
  );
}
