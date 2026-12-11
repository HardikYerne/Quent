"use client";

import { ArrowRightIcon, ArrowUpRightIcon, GlobeIcon, PlayIcon, StarIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { githubRepo, hostname, youtubeEmbed, youtubeId, youtubeThumb } from "@/lib/media";
import { KINDS, type Entry } from "@/lib/store";
import { techName } from "@/lib/technologies";
import { TechIcon } from "./icons";

export function GithubIcon({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

/** YouTube thumbnail that falls back to the always-available HQ size when max-res does not exist. */
function YoutubeThumb({ id, className = "" }: { id: string; className?: string }) {
  const [src, setSrc] = useState(youtubeThumb(id));
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className={className}
      onLoad={(e) => {
        // YouTube serves a 120px grey placeholder when maxres is missing.
        if (e.currentTarget.naturalWidth <= 120 && src.includes("maxres")) setSrc(youtubeThumb(id, "hqdefault"));
      }}
      onError={() => src.includes("maxres") && setSrc(youtubeThumb(id, "hqdefault"))}
    />
  );
}

/** Generated cover when a project has no image or video: themed pattern with the technology icon. */
function GeneratedCover({ entry }: { entry: Entry }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-panel-2">
      <div className="absolute -top-1/3 left-1/2 h-[120%] w-[90%] -translate-x-1/2 rounded-full bg-accent-soft blur-3xl" />
      <div className="relative flex w-[78%] flex-col gap-3 rounded-xl border border-line bg-panel p-4 shadow-pop">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-muted">/{techName(entry.tech).toLowerCase().replace(/\s+/g, "-")}</span>
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[9px] font-semibold text-accent">{KINDS[entry.kind]}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-fg">
            <TechIcon slug={entry.tech} size={16} />
          </span>
          <span className="line-clamp-2 text-[13px] font-bold leading-tight">{entry.title}</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[0.8, 0.55, 0.7].map((w, i) => (
            <div key={i} className="rounded-md border border-line bg-panel-2 p-1.5">
              <div className="h-1 rounded bg-line-strong" style={{ width: `${w * 100}%` }} />
              <div className="mt-1.5 h-2 w-3/5 rounded bg-accent/70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Main image of a project: uploaded cover → video thumbnail → generated cover. */
export function ProjectCover({ entry, className = "" }: { entry: Entry; className?: string }) {
  const vid = youtubeId(entry.videoUrl);
  return (
    <div className={`relative overflow-hidden rounded-xl border border-line bg-panel-2 ${className}`}>
      {entry.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={entry.cover} alt="" className="h-full w-full object-cover" />
      ) : vid ? (
        <>
          <YoutubeThumb id={vid} className="h-full w-full object-cover" />
          <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur">
            <PlayIcon size={12} fill="currentColor" />
          </span>
        </>
      ) : (
        <GeneratedCover entry={entry} />
      )}
    </div>
  );
}

/**
 * Video without the link: a clean thumbnail and our own play button.
 * The YouTube player only loads after you press play.
 */
export function VideoPlayer({ url, title }: { url: string; title: string }) {
  const id = youtubeId(url);
  const [playing, setPlaying] = useState(false);
  useEffect(() => setPlaying(false), [id]);
  if (!id) return null;
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-line bg-black shadow-pop">
      {playing ? (
        <iframe
          src={youtubeEmbed(id)}
          title={title}
          className="absolute inset-0 h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" aria-label="Play video">
          <YoutubeThumb id={id} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-accent-fg shadow-[0_8px_30px_rgb(0_0_0/0.35)] ring-8 ring-white/20 transition-transform duration-200 group-hover:scale-110">
            <PlayIcon size={24} fill="currentColor" className="ml-1" />
          </span>
        </button>
      )}
    </div>
  );
}

type RepoInfo = { description: string | null; stargazers_count: number; language: string | null };

/** Repository card with the GitHub mark; enriches itself with public repo info when available. */
export function GithubCard({ url }: { url: string }) {
  const repo = githubRepo(url);
  const [info, setInfo] = useState<RepoInfo | null>(null);

  useEffect(() => {
    if (!repo) return;
    const ctrl = new AbortController();
    fetch(`https://api.github.com/repos/${repo.owner}/${repo.repo}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setInfo(d))
      .catch(() => {});
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo?.owner, repo?.repo]);

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group flex items-start gap-3 rounded-xl border border-line bg-panel p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-fg text-bg">
        <GithubIcon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted">Source code</span>
        <span className="block truncate text-[14px] font-semibold">
          {repo ? (
            <>
              <span className="font-normal text-muted">{repo.owner} / </span>
              {repo.repo}
            </>
          ) : (
            hostname(url)
          )}
        </span>
        {info?.description && <span className="mt-1 line-clamp-2 block text-xs text-muted">{info.description}</span>}
        {info && (
          <span className="mt-2 flex items-center gap-3 text-[11px] text-muted">
            {info.language && (
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-accent" />
                {info.language}
              </span>
            )}
            <span className="flex items-center gap-1">
              <StarIcon size={11} /> {info.stargazers_count}
            </span>
          </span>
        )}
      </span>
      <ArrowUpRightIcon size={16} className="shrink-0 text-faint transition-colors group-hover:text-fg" />
    </a>
  );
}

export function DeployCard({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group flex items-start gap-3 rounded-xl border border-line bg-panel p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-fg">
        <GlobeIcon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-ok" />
          </span>
          Live deployment
        </span>
        <span className="block truncate text-[14px] font-semibold">{hostname(url)}</span>
        <span className="mt-1 block text-xs text-accent">Open the live site</span>
      </span>
      <ArrowUpRightIcon size={16} className="shrink-0 text-faint transition-colors group-hover:text-fg" />
    </a>
  );
}

/** Image-first project card: main image, title, description, "Explore" link. */
export function ProjectCard({ entry, href }: { entry: Entry; href?: string }) {
  return (
    <Link href={href ?? `/projects/${entry.id}`} className="group flex flex-col">
      <ProjectCover
        entry={entry}
        className="aspect-[16/10] shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-pop"
      />
      <div className="mt-3 flex items-center gap-2 text-[11px] text-muted">
        <TechIcon slug={entry.tech} size={12} />
        {techName(entry.tech)}
        <span className="text-faint">·</span>
        {KINDS[entry.kind]}
        <span className="ml-auto flex items-center gap-1.5">
          {entry.repoUrl && <GithubIcon size={12} />}
          {entry.deployUrl && <GlobeIcon size={12} />}
        </span>
      </div>
      <h3 className="mt-1.5 text-[16px] font-bold leading-snug tracking-tight">{entry.title}</h3>
      {entry.description && <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{entry.description}</p>}
      <span className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-accent">
        Explore {entry.title.split(" ").slice(0, 3).join(" ")}
        <ArrowRightIcon size={15} className="transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
