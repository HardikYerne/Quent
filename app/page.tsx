"use client";

import {
  ArrowRightIcon,
  CheckIcon,
  FlameIcon,
  FlaskConicalIcon,
  FolderIcon,
  FolderPlusIcon,
  LibraryIcon,
  MapIcon,
  PenLineIcon,
  PlusIcon,
  StarIcon,
  UserIcon,
  UsersIcon,
  WorkflowIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Heatmap } from "@/components/Heatmap";
import { FavoriteButton, STAR } from "@/components/FavoriteButton";
import { KindIcon, Progress, StatusIcon, TechIcon } from "@/components/icons";
import { LegacyBanner } from "@/components/LegacyBanner";
import { ScreenShot, type ScreenId } from "@/components/LoginShowcase";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { PromoBanner } from "@/components/PromoBanner";
import { QuickLog } from "@/components/QuickLog";
import { StreakStatus, useStreak } from "@/components/Streak";
import { dateKey, timeAgo } from "@/lib/dates";
import { useFavorites, useMe } from "@/lib/me";
import { KINDS, useData, useHydrated } from "@/lib/store";
import { TECHNOLOGIES, techHref, techName } from "@/lib/technologies";
import { openDialog } from "@/lib/ui";
import { SiteFooter } from "@/components/SiteFooter";

const TOUR: { id: ScreenId; icon: typeof FlameIcon; title: string; text: string; href: string; cta: string }[] = [
  {
    id: "streak",
    icon: FlameIcon,
    title: "Keep a daily streak",
    text: "Every project update, roadmap step or note counts. Your calendar shows each day you showed up.",
    href: "/contributions",
    cta: "See your activity",
  },
  {
    id: "projects",
    icon: FolderIcon,
    title: "Build real projects",
    text: "Add a cover image or video, your GitHub repo and live link, and track it from idea to done.",
    href: "/projects",
    cta: "Open projects",
  },
  {
    id: "workflows",
    icon: WorkflowIcon,
    title: "Map workflows & roadmaps",
    text: "Draw CI/CD pipelines as boxes and arrows, and plan what to learn next with checklists.",
    href: "/workflows",
    cta: "Open workflows",
  },
  {
    id: "people",
    icon: UsersIcon,
    title: "Learn with others",
    text: "Follow people, see the projects they share with you, and send notes, code or files.",
    href: "/people",
    cta: "Find people",
  },
];
const TOUR_MS = 6000;

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const { entries, workflows, roadmaps, contributions } = useData();
  const hydrated = useHydrated();
  const me = useMe();
  const favorites = useFavorites();
  const streak = useStreak();

  const recent = [
    ...entries.map((e) => ({
      id: e.id,
      href: `/projects/${e.id}`,
      title: e.title,
      meta: KINDS[e.kind],
      icon: <KindIcon kind={e.kind} size={15} />,
      status: e.status,
      at: e.updatedAt,
    })),
    ...workflows.map((w) => ({
      id: w.id,
      href: `/workflows/${w.id}`,
      title: w.title,
      meta: `Workflow · ${w.nodes.length} nodes`,
      icon: <WorkflowIcon size={15} />,
      status: undefined,
      at: w.updatedAt,
    })),
    ...roadmaps.map((r) => ({
      id: r.id,
      href: `/roadmaps/${r.id}`,
      title: r.title,
      meta: `Roadmap · ${r.items.filter((i) => i.done).length}/${r.items.length}`,
      icon: <MapIcon size={15} />,
      status: undefined,
      at: r.updatedAt,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);

  const today = contributions.filter((c) => c.date === dateKey());

  const steps: ({ icon: typeof PlusIcon; title: string; done: boolean } & ({ href: string } | { run: () => void }))[] = [
    { icon: UserIcon, title: "Set up your profile", done: !!(me?.image && me.bio), href: "/settings" },
    { icon: FolderPlusIcon, title: "Create a project", done: entries.length > 0, run: () => openDialog({ type: "entry", defaults: { kind: "project" } }) },
    { icon: WorkflowIcon, title: "Draw a workflow", done: workflows.length > 0, run: () => openDialog({ type: "workflow" }) },
    { icon: MapIcon, title: "Plan a roadmap", done: roadmaps.length > 0, run: () => openDialog({ type: "roadmap" }) },
    { icon: PenLineIcon, title: "Log today", done: today.length > 0, run: () => document.getElementById("home-log")?.focus() },
    { icon: StarIcon, title: "Star favorite technologies", done: favorites.length > 0, href: "/technologies" },
    { icon: UsersIcon, title: "Follow people", done: false, href: "/people" },
  ];
  const doneSteps = steps.filter((st) => st.done).length;

  return (
    <>
      <PageHeader crumbs={[{ label: "Home" }]}>
        <button className="btn-primary" onClick={() => openDialog({ type: "entry" })}>
          <PlusIcon size={14} /> New
        </button>
      </PageHeader>
      <PageBody>
        <LegacyBanner />
        <PromoBanner />

        {/* ── Hero ─────────────────────────────────────────── */}
        <section className="relative overflow-hidden rounded-3xl bg-accent text-accent-fg">
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-full"
            style={{ width: 460, height: 460, right: -120, top: -200, background: "color-mix(in srgb, white 14%, transparent)" }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-full"
            style={{ width: 300, height: 300, left: -110, bottom: -190, background: "color-mix(in srgb, black 12%, transparent)" }}
          />
          <div className="relative grid items-center gap-8 p-7 md:p-10 lg:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <div className="text-[12.5px]" style={{ opacity: 0.85 }}>
                {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
              </div>
              <h1 className="mt-2 font-bold tracking-tight" style={{ fontSize: "clamp(28px, 4vw, 40px)", lineHeight: 1.1 }}>
                {hydrated ? greeting() : " "}
                {me?.name ? `, ${me.name.split(" ")[0]}` : ""}
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed" style={{ opacity: 0.9 }}>
                Learn a technology, build real projects, map your path with roadmaps and CI/CD workflows, and keep a
                daily streak while you learn alongside other people.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  className="flex h-10 items-center gap-2 rounded-xl px-4 text-[13.5px] font-semibold transition-transform hover:-translate-y-0.5"
                  style={{ background: "var(--accent-fg)", color: "var(--accent)" }}
                  onClick={() => openDialog({ type: "entry", defaults: { kind: "project" } })}
                >
                  <FolderPlusIcon size={15} /> Start a project
                </button>
                <Link
                  href="/technologies"
                  className="flex h-10 items-center gap-2 rounded-xl px-4 text-[13.5px] font-semibold transition-transform hover:-translate-y-0.5"
                  style={{ background: "color-mix(in srgb, var(--accent-fg) 16%, transparent)" }}
                >
                  <LibraryIcon size={15} /> Explore technologies
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
                {[
                  { n: streak.current, label: "day streak", icon: true },
                  { n: entries.length, label: "projects" },
                  { n: workflows.length + roadmaps.length, label: "plans" },
                  { n: contributions.length, label: "contributions" },
                ].map((x) => (
                  <div key={x.label}>
                    <div className="flex items-center gap-1.5 font-mono text-[24px] font-bold leading-none">
                      {x.icon && <FlameIcon size={20} fill={streak.activeToday ? "currentColor" : "none"} />}
                      {hydrated ? x.n : "–"}
                    </div>
                    <div className="mt-1 text-[12px]" style={{ opacity: 0.8 }}>
                      {x.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="hidden lg:block" style={{ marginRight: -12 }}>
              <ScreenShot id="projects" width={470} />
            </div>
          </div>
        </section>

        {/* ── Getting started (only until everything is done) ── */}
        {hydrated && doneSteps < steps.length && (
          <section className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 px-1">
            <div className="flex items-center gap-3">
              <div className="relative h-10 w-10">
                <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90">
                  <circle cx="18" cy="18" r="15" fill="none" stroke="var(--border)" strokeWidth="3.5" />
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="var(--accent-ink)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={`${(doneSteps / steps.length) * 94.2} 94.2`}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-semibold">
                  {doneSteps}/{steps.length}
                </span>
              </div>
              <div>
                <div className="text-[14px] font-semibold">Getting started</div>
                <div className="text-[12px] text-muted">A few steps to make Quant yours</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {steps.map((st) => {
                const body = (
                  <>
                    {st.done ? <CheckIcon size={13} /> : <st.icon size={13} />}
                    {st.title}
                  </>
                );
                const cls = `flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors ${
                  st.done ? "text-muted line-through" : "bg-accent-soft text-accent hover:bg-accent hover:text-accent-fg"
                }`;
                const style = st.done ? { background: "color-mix(in srgb, var(--ok) 12%, transparent)" } : undefined;
                return "href" in st ? (
                  <Link key={st.title} href={st.href} className={cls} style={style}>
                    {body}
                  </Link>
                ) : (
                  <button key={st.title} onClick={st.run} className={cls} style={style} disabled={st.done}>
                    {body}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ── Progress: streak calendar + quick log ─────────── */}
        <section className="panel mt-6 p-5 md:p-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold tracking-tight">Your progress</h2>
              <div className="mt-1">
                <StreakStatus />
              </div>
            </div>
            <div className="flex gap-6 text-right">
              <div>
                <div className="font-mono text-[18px] font-semibold">{hydrated ? streak.longest : "–"}</div>
                <div className="text-[11.5px] text-muted">longest streak</div>
              </div>
              <div>
                <div className="font-mono text-[18px] font-semibold">{hydrated ? streak.week : "–"}</div>
                <div className="text-[11.5px] text-muted">last 7 days</div>
              </div>
            </div>
          </div>
          <Heatmap contributions={contributions} />
          <div className="mt-5 grid items-start gap-3 border-t border-line pt-5 md:grid-cols-[180px_1fr]">
            <div>
              <div className="text-[13.5px] font-semibold">Log today</div>
              <div className="text-[12px] text-muted">{hydrated ? today.length : "–"} logged so far</div>
            </div>
            <QuickLog id="home-log" />
          </div>
        </section>

        {/* ── Continue ─────────────────────────────────────── */}
        <section className="panel mt-6 grid overflow-hidden md:grid-cols-[1.4fr_1fr]">
          <div className="p-5 md:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[16px] font-bold tracking-tight">Pick up where you left off</h2>
              <Link href="/projects" className="text-xs text-muted hover:text-fg">
                View all
              </Link>
            </div>
            {hydrated && recent.length === 0 ? (
              <div className="flex flex-col items-start gap-3 py-6">
                <p className="text-[13px] text-muted">Nothing here yet. Your latest projects, workflows and roadmaps will show up here.</p>
                <button className="btn-primary" onClick={() => openDialog({ type: "entry", defaults: { kind: "project" } })}>
                  <PlusIcon size={14} /> Create your first project
                </button>
              </div>
            ) : (
              <div className="-mx-2 flex flex-col">
                {recent.map((r) => (
                  <Link key={r.id} href={r.href} className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-hover">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">{r.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium group-hover:text-accent">{r.title}</span>
                      <span className="block truncate text-[12px] text-muted">{r.meta}</span>
                    </span>
                    {r.status && <StatusIcon status={r.status} />}
                    <span className="w-14 text-right text-[11.5px] text-faint">{timeAgo(r.at)}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="border-t border-line bg-panel-2 p-5 md:border-l md:border-t-0 md:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[16px] font-bold tracking-tight">Roadmaps</h2>
              <Link href="/roadmaps" className="text-xs text-muted hover:text-fg">
                View all
              </Link>
            </div>
            {roadmaps.length === 0 ? (
              <div className="flex flex-col items-start gap-3 py-6">
                <p className="text-[13px] text-muted">Plan what to learn next and tick it off step by step.</p>
                <button className="btn" onClick={() => openDialog({ type: "roadmap" })}>
                  <MapIcon size={14} /> Create a roadmap
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {roadmaps.slice(0, 4).map((r) => {
                  const done = r.items.filter((i) => i.done).length;
                  const pct = r.items.length ? Math.round((done / r.items.length) * 100) : 0;
                  return (
                    <Link key={r.id} href={`/roadmaps/${r.id}`} className="group">
                      <div className="mb-1.5 flex justify-between gap-2 text-[13px]">
                        <span className="truncate font-medium group-hover:text-accent">{r.title}</span>
                        <span className="font-mono text-xs text-muted">{pct}%</span>
                      </div>
                      <Progress value={pct / 100} />
                    </Link>
                  );
                })}
              </div>
            )}
            <Link
              href="/labs"
              className="mt-6 flex items-center gap-3 rounded-xl p-3 text-[12.5px] transition-colors hover:bg-hover"
              style={{ background: "color-mix(in srgb, var(--accent-ink) 8%, transparent)" }}
            >
              <FlaskConicalIcon size={16} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1 text-muted">
                <b className="font-semibold text-fg">CI/CD lab</b> · watch a pipeline run step by step
              </span>
              <ArrowRightIcon size={13} className="text-accent" />
            </Link>
          </div>
        </section>

        <Tour />

        {/* ── Favorite technologies ─────────────────────────── */}
        {favorites.length > 0 && (
          <section className="mt-14">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-[22px] font-bold tracking-tight">
                  <StarIcon size={20} style={{ color: STAR, fill: STAR }} /> Your favorite technologies
                </h2>
                <p className="mt-1 text-[13.5px] text-muted">Jump back into what you care about most.</p>
              </div>
              <Link href="/technologies" className="flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
                Manage <ArrowRightIcon size={13} />
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {favorites.slice(0, 24).map((slug) => (
                <span key={slug} className="group flex items-center rounded-full border border-line bg-panel transition-colors hover:border-accent">
                  <Link href={techHref(slug)} className="flex h-9 items-center gap-2 pl-3 pr-1 text-[13px] font-medium">
                    <TechIcon slug={slug} size={14} className="text-accent" />
                    {techName(slug)}
                  </Link>
                  <FavoriteButton slug={slug} className="mr-1 rounded-full" />
                </span>
              ))}
            </div>
          </section>
        )}

        {/* ── Learning spaces ───────────────────────────────── */}
        <section className="mb-6 mt-14">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-[22px] font-bold tracking-tight">Start learning</h2>
              <p className="mt-1 text-[13.5px] text-muted">Guided spaces with modules, code samples and labs.</p>
            </div>
            <Link href="/technologies" className="flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
              All technologies <ArrowRightIcon size={13} />
            </Link>
          </div>
          <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {TECHNOLOGIES.slice(0, 6).map((t) => (
              <div key={t.slug} className="group flex items-center gap-2 rounded-2xl pr-2 transition-colors hover:bg-hover">
                <Link href={techHref(t.slug)} className="flex min-w-0 flex-1 items-center gap-4 p-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent font-mono text-[13px] font-bold text-accent-fg transition-transform group-hover:scale-105">
                    {t.glyph}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[14.5px] font-semibold">
                      {t.name}
                      {t.labReady && <span className="rounded-full bg-accent-soft px-2 py-px text-[10.5px] font-semibold text-accent">Lab</span>}
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-[12.5px] text-muted">{t.summary}</span>
                  </span>
                </Link>
                <FavoriteButton slug={t.slug} />
              </div>
            ))}
          </div>
        </section>

        <SiteFooter />
      </PageBody>
    </>
  );
}

/** One big picture of a part of the app, with tabs that cycle on their own (pause on hover). */
function Tour() {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const go = (n: number, forward?: boolean) => {
    setI((cur) => {
      if (n !== cur) setDir(forward ?? n > cur ? 1 : -1);
      return n;
    });
  };
  // Hovering a tab shows its picture; a short delay keeps a quick sweep across the list from flickering.
  const hoverTab = (n: number) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => go(n), 120);
  };

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => go((i + 1) % TOUR.length, true), TOUR_MS);
    return () => clearTimeout(t);
  }, [i, paused]);
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const s = TOUR[i];

  return (
    <section className="mt-14" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="mb-5">
        <h2 className="text-[22px] font-bold tracking-tight">What you can do on Quant</h2>
        <p className="mt-1 text-[13.5px] text-muted">Everything you learn and build, in one place.</p>
      </div>
      <div className="panel grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="flex flex-col gap-1 p-3 md:p-4">
          {TOUR.map((t, n) => {
            const active = n === i;
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                onClick={() => go(n)}
                onMouseEnter={() => hoverTab(n)}
                onMouseLeave={() => clearTimeout(hoverTimer.current)}
                onFocus={() => go(n)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && go(n)}
                className={`relative cursor-pointer overflow-hidden rounded-2xl p-4 text-left transition-colors duration-300 ${active ? "bg-accent-soft" : "hover:bg-hover"}`}
              >
                <div className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? "bg-accent text-accent-fg" : "bg-panel-2 text-muted"}`}>
                    <t.icon size={16} />
                  </span>
                  <span className={`text-[14.5px] font-semibold ${active ? "text-accent" : ""}`}>{t.title}</span>
                </div>
                {active && (
                  <div className="tour-text">
                    <p className="mt-2 text-[13px] leading-relaxed text-muted" style={{ paddingLeft: 48 }}>
                      {t.text}
                    </p>
                    <Link href={t.href} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent hover:underline" style={{ marginLeft: 48 }}>
                      {t.cta} <ArrowRightIcon size={12} />
                    </Link>
                    <span className="absolute bottom-0 left-4 right-4 h-0.5 overflow-hidden rounded-full">
                      <span
                        key={`${i}-${paused}`}
                        className="block h-full origin-left bg-accent"
                        style={paused ? { transform: "scaleX(1)" } : { animation: `tour-progress ${TOUR_MS}ms linear forwards` }}
                      />
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-center overflow-hidden bg-accent p-6" style={{ minHeight: 400 }}>
          <div key={s.id} className={dir === 1 ? "tour-in-up" : "tour-in-down"}>
            <ScreenShot id={s.id} width={500} />
          </div>
        </div>
      </div>
    </section>
  );
}
