"use client";

import { ArrowRightIcon, CheckIcon, FlameIcon, FolderIcon, GlobeIcon, MapIcon, MessageSquareIcon, PlayIcon, SearchIcon, UsersIcon, WorkflowIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { ALL_TECH, CATEGORIES } from "@/lib/catalog";
import { LogoMark } from "./Logo";
import { GithubIcon } from "./media";

/**
 * Login-page mock screens of the app: a cycling tour on the left, and small previews for the header's dropdowns. Everything is drawn with theme colours and solid fills.
 */


const card = "rounded-2xl border border-line bg-panel text-fg shadow-pop";

/* ---------------- activity: streak ---------------- */

const DAY = ["var(--day-empty)", "var(--day-green)", "var(--day-yellow)", "var(--day-blue)", "var(--day-red)"];
function pattern(i: number) {
  // deterministic "real-looking" history that gets busier towards today
  const w = Math.floor(i / 7);
  const r = (i * 7919) % 23;
  if (w > 15) return r % 5 === 0 ? 3 : r % 4 === 0 ? 2 : 1;
  if (r < 4 + w / 2) return r % 6 === 0 ? 3 : r % 5 === 0 ? 2 : 1;
  if (r === 22 && w > 6) return 4;
  return 0;
}

function StreakSlide() {
  return (
    <div className="relative h-full">
      <div className={`${card} absolute left-0 right-10 top-4 p-5`}>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[12px] font-medium text-muted">Current streak</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[30px] font-bold leading-none">
              <FlameIcon size={26} className="text-accent" fill="currentColor" /> 23 <span className="text-[14px] font-medium text-muted">days</span>
            </div>
          </div>
          <div className="text-right text-[12px] text-muted">
            Longest <b className="text-fg">41</b>
            <br />
            This week <b className="text-fg">14</b> contrib.
          </div>
        </div>
        <div className="mt-4 grid grid-flow-col grid-rows-7 gap-[3px]">
          {Array.from({ length: 7 * 20 }).map((_, i) => (
            <span key={i} className="aspect-square rounded-[3px]" style={{ background: DAY[pattern(i)] }} />
          ))}
        </div>
        <div className="mt-3 flex gap-3 text-[11px] text-muted">
          {[
            ["Contributed", 1],
            ["Logged", 2],
            ["Multiple", 3],
            ["Missed", 4],
          ].map(([l, c]) => (
            <span key={l} className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: DAY[c as number] }} /> {l}
            </span>
          ))}
        </div>
      </div>
      <div className={`${card} art-float absolute bottom-2 right-0 w-[260px] p-3.5`}>
        <div className="flex items-center gap-2 text-[12px] font-semibold">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ok text-white">
            <CheckIcon size={12} strokeWidth={3} />
          </span>
          Logged today
        </div>
        <p className="mt-1.5 text-[12.5px] text-muted">Fixed the Docker build cache — CI is 3× faster.</p>
      </div>
    </div>
  );
}

/* ---------------- learn: workflows + roadmap ---------------- */

function WorkflowsSlide() {
  const nodes = ["Push", "Test", "Build", "Deploy"];
  return (
    <div className="relative h-full">
      <div className={`${card} absolute left-0 right-6 top-2 p-5`}>
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold">CI/CD pipeline</span>
          <span className="flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-semibold text-accent-fg">
            <PlayIcon size={9} fill="currentColor" /> Running
          </span>
        </div>
        <svg viewBox="0 0 400 70" className="mt-3 w-full">
          {nodes.slice(1).map((_, i) => (
            <path key={i} d={`M${i * 105 + 78},35 H${(i + 1) * 105}`} stroke="var(--accent-ink)" strokeWidth="2" className="edge-flow" fill="none" />
          ))}
          {nodes.map((n, i) => (
            <g key={n}>
              <rect x={i * 105} y="12" width="78" height="46" rx="10" fill="var(--panel)" stroke={i < 2 ? "var(--ok)" : i === 2 ? "var(--accent-ink)" : "var(--border-strong)"} strokeWidth="1.6" />
              <circle cx={i * 105 + 15} cy="35" r="5" fill={i < 2 ? "var(--ok)" : i === 2 ? "var(--accent-ink)" : "var(--border-strong)"}>
                {i === 2 && <animate attributeName="opacity" values="1;0.25;1" dur="1.1s" repeatCount="indefinite" />}
              </circle>
              <text x={i * 105 + 26} y="39.5" fontSize="12" fontWeight="600" fill="var(--text)">
                {n}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className={`${card} art-float absolute left-8 right-0 top-[180px] p-4`}>
        <div className="flex items-center justify-between text-[13px] font-semibold">
          Roadmap · Become a DevOps engineer <span className="text-[12px] font-medium text-muted">58%</span>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {[
            ["Linux & Git", 100],
            ["Docker & containers", 80],
            ["Kubernetes", 35],
          ].map(([t, p]) => (
            <div key={t} className="flex items-center gap-3 text-[12px]">
              <span className="w-36 shrink-0 truncate text-muted">{t}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-hover">
                <span className="block h-full rounded-full" style={{ width: `${p}%`, background: p === 100 ? "var(--ok)" : "var(--accent-ink)" }} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- shared ---------------- */

function Face({ letter, hue }: { letter: string; hue: number }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold" style={{ background: `hsl(${hue} 70% 90%)`, color: `hsl(${hue} 60% 32%)` }}>
      {letter}
    </span>
  );
}

/* ---------------- projects ---------------- */

function ProjectsSlide() {
  return (
    <div className="relative h-full">
      <div className={`${card} absolute left-0 top-2 w-[78%] overflow-hidden`}>
        <div className="relative flex aspect-[16/8] items-center justify-center bg-[#0d0d10]">
          <div className="absolute inset-x-6 top-5 flex flex-col gap-1.5 font-mono text-[10.5px] leading-tight">
            <span className="text-[#8b8b95]">{"// server.ts"}</span>
            <span className="text-[#e6e6ea]">
              <span className="text-[#c792ea]">const</span> io = <span className="text-[#82aaff]">new</span> Server(http)
            </span>
            <span className="text-[#e6e6ea]">
              io.<span className="text-[#82aaff]">on</span>(<span className="text-[#c3e88d]">&quot;message&quot;</span>, broadcast)
            </span>
          </div>
          <span className="relative mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-fg shadow-pop">
            <PlayIcon size={20} fill="currentColor" />
          </span>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-muted">FastAPI · Project</div>
          <div className="text-[16px] font-bold">Realtime Chat API</div>
          <div className="mt-0.5 text-[12.5px] text-muted">WebSockets + Redis pub/sub, deployed on Vercel.</div>
          <div className="mt-2 text-[12.5px] font-semibold text-accent">Explore Realtime Chat →</div>
        </div>
      </div>
      <div className={`${card} art-float absolute right-0 top-10 w-[200px] p-3`}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-fg text-panel">
            <GithubIcon size={16} />
          </span>
          <div className="min-w-0">
            <div className="text-[10.5px] text-muted">Source code</div>
            <div className="truncate text-[12.5px] font-semibold">you / chat-api</div>
          </div>
        </div>
      </div>
      <div className={`${card} absolute bottom-6 right-4 w-[210px] p-3`}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-fg">
            <GlobeIcon size={16} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[10.5px] text-muted">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" /> Live deployment
            </div>
            <div className="truncate text-[12.5px] font-semibold">chat-api.vercel.app</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- people + notes ---------------- */

function PeopleSlide() {
  return (
    <div className="relative h-full">
      <div className={`${card} art-float absolute left-0 top-2 z-10 w-[280px] p-3.5`}>
        <div className="flex items-center gap-3">
          <Face letter="A" hue={180} />
          <div className="min-w-0 flex-1 text-[12.5px]">
            <b>alice</b> <span className="text-muted">wants to follow you</span>
          </div>
        </div>
        <div className="mt-2.5 flex gap-1.5 pl-12">
          <span className="flex h-7 items-center gap-1 rounded-lg bg-accent px-3 text-[12px] font-semibold text-accent-fg">
            <CheckIcon size={12} /> Accept
          </span>
          <span className="flex h-7 items-center rounded-lg border border-line px-3 text-[12px]">Decline</span>
        </div>
      </div>
      <div className={`${card} absolute bottom-2 right-0 top-[120px] w-[62%] overflow-hidden bg-panel-2`}>
        <div className="flex items-center gap-2.5 border-b border-line bg-panel px-3.5 py-2.5">
          <Face letter="B" hue={262} />
          <div className="text-[12.5px]">
            <div className="font-semibold">bob</div>
            <div className="text-[11px] text-muted">@bob · following</div>
          </div>
          <MessageSquareIcon size={15} className="ml-auto text-muted" />
        </div>
        <div className="flex flex-col gap-2 p-3">
          <div className="w-fit max-w-[85%] rounded-2xl rounded-bl-md border border-line bg-panel px-3 py-2 text-[12.5px]">How did you set up the deploy step?</div>
          <div className="ml-auto max-w-[90%] overflow-hidden rounded-2xl rounded-br-md bg-accent text-accent-fg">
            <pre className="m-2 rounded-lg bg-[#0d0d10] p-2.5 font-mono text-[10.5px] leading-relaxed text-[#e6e6ea]">
              {"- run: npm run build\n- uses: vercel/deploy@v3"}
            </pre>
            <div className="px-3 pb-2 text-[12px]">Here&apos;s my workflow 👆</div>
          </div>
          <div className="w-fit rounded-2xl rounded-bl-md border border-line bg-panel px-3 py-2 text-[12.5px]">
            <span className="flex items-center gap-2">
              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-[4px] bg-ok text-white">
                <CheckIcon size={10} strokeWidth={3} />
              </span>
              <span className="line-through opacity-60">Try it on my repo</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- home: dashboard ---------------- */

function HomeSlide() {
  const stats = [
    ["Projects", "12"],
    ["Topics", "48"],
    ["Roadmaps", "3"],
    ["Streak", "23d"],
  ];
  return (
    <div className="relative h-full">
      <div className={`${card} absolute left-0 right-8 top-2 p-5`}>
        <div className="text-[12px] font-medium text-muted">Good morning 👋</div>
        <div className="mt-0.5 text-[20px] font-bold tracking-tight">Pick up where you left off</div>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {stats.map(([l, v]) => (
            <div key={l} className="rounded-xl border border-line bg-panel-2 px-3 py-2.5">
              <div className="text-[18px] font-bold leading-none">{v}</div>
              <div className="mt-1 text-[11px] text-muted">{l}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-faint">Jump back in</div>
        <div className="mt-2 flex flex-col gap-1.5">
          {[
            [FolderIcon, "Realtime Chat API", "Project · edited 2h ago"],
            [WorkflowIcon, "CI/CD pipeline", "Workflow · 3 of 4 steps"],
            [MapIcon, "Become a DevOps engineer", "Roadmap · 58%"],
          ].map(([I, t, d]) => {
            const Icon = I as typeof FolderIcon;
            return (
              <div key={t as string} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-hover">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Icon size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold">{t as string}</div>
                  <div className="text-[11px] text-muted">{d as string}</div>
                </div>
                <ArrowRightIcon size={14} className="text-faint" />
              </div>
            );
          })}
        </div>
      </div>
      <div className={`${card} art-float absolute bottom-0 right-0 w-[230px] p-3.5`}>
        <div className="flex items-center gap-2 text-[12px] font-semibold">
          <FlameIcon size={15} className="text-accent" fill="currentColor" /> 23-day streak
        </div>
        <div className="mt-2 flex gap-1">
          {[1, 3, 1, 2, 3, 1, 3].map((c, i) => (
            <span key={i} className="h-4 flex-1 rounded-[4px]" style={{ background: DAY[c] }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- technology: catalog ---------------- */

function TechSlide() {
  const cats = CATEGORIES.slice(0, 6);
  const chips = CATEGORIES.flatMap((c) => c.items.slice(0, 1)).slice(0, 8);
  return (
    <div className="relative h-full">
      <div className={`${card} absolute left-0 right-0 top-2 p-5`}>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[18px] font-bold tracking-tight">Technology library</div>
            <div className="text-[12px] text-muted">
              {ALL_TECH.length} technologies · {CATEGORIES.length} categories
            </div>
          </div>
          <div className="flex h-8 w-44 items-center gap-2 rounded-lg border border-line bg-panel-2 px-2.5 text-[12px] text-faint">
            <SearchIcon size={13} /> Search anything…
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {cats.map((c, i) => (
            <div key={c.slug} className="rounded-xl border border-line bg-panel-2 p-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg text-[12px] font-bold text-white" style={{ background: `hsl(${(i * 47 + 262) % 360} 65% 55%)` }}>
                {c.name[0]}
              </span>
              <div className="mt-2 truncate text-[12.5px] font-semibold">{c.name}</div>
              <div className="text-[11px] text-muted">{c.items.length} topics</div>
            </div>
          ))}
        </div>
      </div>
      <div className={`${card} art-float absolute -bottom-9 left-6 right-6 p-3`}>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-faint">Start a project on any topic</div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((t) => (
            <span key={t} className="rounded-full border border-line bg-panel-2 px-2.5 py-1 text-[11.5px] font-medium">
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- about: what quant is ---------------- */

function AboutSlide() {
  const features = [
    [FlameIcon, "Daily streak", "Log progress, keep momentum"],
    [FolderIcon, "Real projects", "Demo, repo and live link"],
    [WorkflowIcon, "Workflows & roadmaps", "Plan it, then run it"],
    [UsersIcon, "People & notes", "Follow builders, share work"],
  ];
  return (
    <div className="relative h-full">
      <div className={`${card} absolute left-0 right-10 top-2 p-6`}>
        <div className="flex items-center gap-3">
          <LogoMark size={40} />
          <div>
            <div className="text-[22px] font-bold leading-none tracking-tight">quant</div>
            <div className="mt-1 text-[12.5px] text-muted">Learn tech by building, every day.</div>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {features.map(([I, t, d]) => {
            const Icon = I as typeof FlameIcon;
            return (
              <div key={t as string} className="rounded-xl border border-line bg-panel-2 p-3">
                <Icon size={16} className="text-accent" />
                <div className="mt-2 text-[12.5px] font-semibold">{t as string}</div>
                <div className="text-[11px] text-muted">{d as string}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div className={`${card} art-float absolute bottom-0 right-0 z-10 w-[250px] p-3.5`}>
        <div className="flex items-center gap-3">
          <Face letter="A" hue={180} />
          <div className="min-w-0 flex-1 text-[12.5px]">
            <b>alice</b> <span className="text-muted">followed you back</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Every mock screen, by id. Used by the tour below and by the login header's dropdown previews. */
const SCREENS = {
  home: HomeSlide,
  streak: StreakSlide,
  projects: ProjectsSlide,
  workflows: WorkflowsSlide,
  people: PeopleSlide,
  technology: TechSlide,
  about: AboutSlide,
};
export type ScreenId = keyof typeof SCREENS;

const W = 560;
const H = 400;

/** A mock screen shrunk to `width` px — a "picture" of that part of the app. */
export function ScreenShot({ id, width }: { id: ScreenId; width: number }) {
  const View = SCREENS[id];
  const z = width / (W + 24);
  // extra room below: some screens have a card floating past their bottom edge
  return (
    <div className="relative overflow-hidden" style={{ width, height: (H + 60) * z }}>
      <div className="relative" style={{ width: W, height: H, zoom: z, margin: 12 }}>
        <View />
      </div>
    </div>
  );
}

const SLIDES = [
  { id: "streak", label: "Streak", icon: FlameIcon, title: "Show up every day" },
  { id: "projects", label: "Projects", icon: FolderIcon, title: "Build real projects" },
  { id: "workflows", label: "Workflows", icon: WorkflowIcon, title: "Pipelines & roadmaps" },
  { id: "people", label: "People", icon: UsersIcon, title: "Learn with others" },
] as const;
const DURATION = 5000;

/** Left side of the login page: a product tour that cycles (pause on hover, click a tab to jump). */
export function LoginShowcase() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((n) => (n + 1) % SLIDES.length), DURATION);
    return () => clearTimeout(t);
  }, [i, paused]);

  const s = SLIDES[i];
  const View = SCREENS[s.id];

  return (
    <aside
      className="login-showcase relative hidden flex-col overflow-hidden border-r border-line bg-panel-2 p-10 lg:flex xl:p-12"
      style={{ backgroundImage: "radial-gradient(var(--grid-dot) 1.2px, transparent 1.2px)", backgroundSize: "22px 22px" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className="pointer-events-none absolute -right-40 -top-40 h-[460px] w-[460px] rounded-full bg-hover showcase-orb-a" />
      <span className="pointer-events-none absolute -bottom-52 -left-32 h-[400px] w-[400px] rounded-full bg-panel showcase-orb-b" />

      <div className="relative flex flex-1 items-center justify-center">
        <div className="relative w-full max-w-[560px]" style={{ height: 380, zoom: 1.1 }}>
          <div key={s.id} className="art-swap absolute inset-0">
            <View />
          </div>
        </div>
      </div>

      <div className="relative mt-6">
        <div className="mx-auto grid max-w-[600px] grid-cols-4 gap-3">
          {SLIDES.map((x, n) => (
            <button key={x.id} onClick={() => setI(n)} className="group text-left" title={x.title}>
              <span className="block h-1 overflow-hidden rounded-full bg-line-strong">
                <span
                  key={n === i ? `${i}-${paused}` : "idle"}
                  className="block h-full origin-left rounded-full bg-accent"
                  style={{
                    transform: n < i ? "scaleX(1)" : n > i ? "scaleX(0)" : undefined,
                    animation: n === i ? `tour-progress ${DURATION}ms linear forwards` : undefined,
                    animationPlayState: paused ? "paused" : "running",
                  }}
                />
              </span>
              <span className={`mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold transition-colors ${n === i ? "text-fg" : "text-muted group-hover:text-fg"}`}>
                <x.icon size={13} className={n === i ? "text-accent" : ""} /> {x.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
