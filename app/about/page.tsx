import {
  ArrowRightIcon,
  BookOpenIcon,
  BotIcon,
  Code2Icon,
  EyeIcon,
  FlameIcon,
  GlobeIcon,
  HammerIcon,
  KeyRoundIcon,
  LayersIcon,
  LightbulbIcon,
  LockKeyholeIcon,
  MapIcon,
  MessagesSquareIcon,
  MonitorPlayIcon,
  Share2Icon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon,
  VideoIcon,
  WorkflowIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { TechIcon } from "@/components/icons";
import { ALL_TECH, CATEGORIES } from "@/lib/catalog";
import { TECHNOLOGIES } from "@/lib/technologies";

export const metadata = { title: "About" };

const STEPS: [LucideIcon, string, string][] = [
  [BookOpenIcon, "Learn", "Concepts and terminology, explained plainly."],
  [LightbulbIcon, "Understand", "How the system works on the inside."],
  [EyeIcon, "Visualize", "Interactive labs and diagrams."],
  [Code2Icon, "Implement", "Real configuration and source code."],
  [HammerIcon, "Build", "Your own projects, workflows and roadmaps."],
  [Share2Icon, "Share", "Show your work and learn with others."],
];

type Feature = { icon: LucideIcon; title: string; text: string; tint: string };
const GROUPS: { label: string; title: string; items: Feature[] }[] = [
  {
    label: "Learn",
    title: "Everything you need to master a technology",
    items: [
      { icon: LayersIcon, title: "Technology spaces", text: "One place per technology: learning path, hands-on lab, source code and your own work.", tint: "#7c3aed" },
      { icon: WorkflowIcon, title: "Workflows", text: "Draw pipelines and processes as connected steps, then run them to watch the flow.", tint: "#0ea5e9" },
      { icon: MapIcon, title: "Roadmaps", text: "Plan any project in phases and tick items off as you go.", tint: "#10b981" },
      { icon: FlameIcon, title: "Daily streak", text: "A calendar that lights up every day you show up and keeps you coming back.", tint: "#f97316" },
    ],
  },
  {
    label: "Collaborate",
    title: "Build together, in real time",
    items: [
      { icon: MessagesSquareIcon, title: "Chat & groups", text: "Direct messages, group chats, read receipts, files and code snippets.", tint: "#6366f1" },
      { icon: VideoIcon, title: "Meetings", text: "Video calls with screen sharing, live captions and remote pointing on shared screens.", tint: "#ec4899" },
      { icon: MonitorPlayIcon, title: "Code rooms", text: "Edit the same code together live, run it in the browser and download it as a zip.", tint: "#14b8a6" },
      { icon: UsersIcon, title: "Communities", text: "Spaces with channels, events and members around the topics you care about.", tint: "#eab308" },
    ],
  },
  {
    label: "AI",
    title: "An assistant that works for you",
    items: [
      { icon: SparklesIcon, title: "Personal assistant", text: "Asks about your work, suggests what to learn next and drafts roadmaps — you approve every action.", tint: "#8b5cf6" },
      { icon: BotIcon, title: "Meeting agent", text: "Listens to the meeting, writes notes and builds your own schedule of work from it — then answers your questions.", tint: "#06b6d4" },
    ],
  },
];

const TRUST: [LucideIcon, string, string][] = [
  [KeyRoundIcon, "Secure sign-in", "Passwords hashed with scrypt, email-verified accounts, one-time codes, Google and GitHub."],
  [LockKeyholeIcon, "Secret chats", "End-to-end encrypted conversations: the server only ever sees ciphertext."],
  [ShieldCheckIcon, "You're in control", "Choose who sees your profile and work, block people, download or delete everything."],
];

export default function AboutPage() {
  const stats = [
    { value: `${ALL_TECH.length}+`, label: "technologies" },
    { value: String(CATEGORIES.length), label: "categories" },
    { value: String(TECHNOLOGIES.length), label: "hands-on spaces" },
    { value: "1", label: "workspace for it all" },
  ];

  return (
    <>
      <PageHeader crumbs={[{ label: "About" }]} />
      <PageBody>
        {/* Hero */}
        <section className="chat-hero-glow relative overflow-hidden rounded-3xl border border-line bg-panel px-6 py-12 shadow-pop sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1.35fr_1fr]">
          <div className="flex flex-col items-start">
            <span className="flex items-center gap-2 rounded-full border border-line bg-panel/80 py-1 pl-1 pr-3 text-[12px] font-medium text-muted backdrop-blur">
              <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-fg">About</span>
              Learn engineering by building it
            </span>
            <div className="mt-6 flex items-center gap-3">
              <LogoMark size={44} />
              <span className="text-[22px] font-semibold tracking-tight">quant</span>
            </div>
            <h1 className="mt-5 max-w-3xl text-[34px] font-bold leading-[1.1] tracking-tight sm:text-[48px]">
              One place to <span className="text-accent">learn</span>, <span className="text-accent">build</span> and{" "}
              <span className="text-accent">collaborate</span> on engineering.
            </h1>
            <p className="mt-5 max-w-2xl text-[15.5px] leading-relaxed text-muted">
              Quant brings DevOps, cloud, system design, networking, databases and AI/ML into one workspace. Instead of only reading about a
              technology, you see how it works inside, try it in a lab, build your own projects around it — and do it together with chat, meetings
              and live code rooms.
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Link href="/technologies" className="btn-primary h-11 px-5 text-[14px]">
                Explore the library <ArrowRightIcon size={15} />
              </Link>
              <Link href="/labs" className="btn h-11 px-5 text-[14px]">
                Try a lab
              </Link>
            </div>
          </div>
          <HeroPreview />
          </div>
          <dl className="relative mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-panel/80 px-4 py-3.5 backdrop-blur">
                <dt className="sr-only">{s.label}</dt>
                <dd className="text-[26px] font-bold tracking-tight">{s.value}</dd>
                <dd className="text-[12.5px] text-muted">{s.label}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Method */}
        <section className="mt-14">
          <SectionTitle label="The method" title="Six steps from first read to shipped project" />
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {STEPS.map(([Icon, title, text], i) => (
              <li key={title} className="group relative rounded-2xl border border-line bg-panel p-4 transition-all hover:-translate-y-0.5 hover:border-accent hover:shadow-pop">
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent transition-colors group-hover:bg-accent group-hover:text-accent-fg">
                    <Icon size={17} />
                  </span>
                  <span className="font-mono text-[11px] text-faint">0{i + 1}</span>
                </div>
                <div className="mt-3 text-[14.5px] font-semibold">{title}</div>
                <p className="mt-1 text-[12.5px] leading-snug text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Features */}
        {GROUPS.map((g) => (
          <section key={g.label} className="mt-14">
            <SectionTitle label={g.label} title={g.title} />
            <div className={`mt-6 grid gap-3 sm:grid-cols-2 ${g.items.length > 2 ? "lg:grid-cols-4" : ""}`}>
              {g.items.map((f) => (
                <div key={f.title} className="group relative overflow-hidden rounded-2xl border border-line bg-panel p-5 transition-all hover:-translate-y-0.5 hover:shadow-pop">
                  <div
                    className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-0 blur-2xl transition-opacity group-hover:opacity-100"
                    style={{ background: `color-mix(in srgb, ${f.tint} 22%, transparent)` }}
                  />
                  <span
                    className="relative flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ background: `color-mix(in srgb, ${f.tint} 14%, transparent)`, color: f.tint }}
                  >
                    <f.icon size={19} />
                  </span>
                  <div className="relative mt-4 text-[15px] font-semibold">{f.title}</div>
                  <p className="relative mt-1.5 text-[13px] leading-relaxed text-muted">{f.text}</p>
                </div>
              ))}
            </div>
          </section>
        ))}

        {/* Trust */}
        <section className="mt-14 rounded-3xl border border-line bg-panel-2 p-6 sm:p-8">
          <SectionTitle label="Privacy & security" title="Your work and conversations stay yours" />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {TRUST.map(([Icon, title, text]) => (
              <div key={title} className="flex gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-panel text-ok shadow-sm ring-1 ring-line">
                  <Icon size={18} />
                </span>
                <div>
                  <div className="text-[14.5px] font-semibold">{title}</div>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Technologies */}
        <section className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionTitle label="Hands-on spaces" title="Start with a guided technology" />
            <Link href="/technologies" className="flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
              <GlobeIcon size={14} /> All {ALL_TECH.length} technologies <ArrowRightIcon size={13} />
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {TECHNOLOGIES.map((t) => (
              <Link
                key={t.slug}
                href={`/${t.slug}`}
                className="flex h-10 items-center gap-2 rounded-full border border-line bg-panel pl-1.5 pr-4 text-[13px] font-medium transition-all hover:-translate-y-0.5 hover:border-accent hover:text-accent"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft">
                  <TechIcon slug={t.slug} size={14} className="text-accent" />
                </span>
                {t.name}
              </Link>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="relative mt-14 overflow-hidden rounded-3xl bg-accent px-6 py-10 text-accent-fg sm:px-12">
          <div className="pointer-events-none absolute -bottom-20 -right-10 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div>
              <h2 className="text-[24px] font-bold tracking-tight sm:text-[28px]">Ready to build something?</h2>
              <p className="mt-1.5 max-w-xl text-[14px] opacity-85">Create a free account, pick a technology and start your streak today.</p>
            </div>
            <Link href="/login?mode=signup" className="flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-[14px] font-semibold text-[#1d1530] transition-transform hover:scale-[1.03]">
              Get started <ArrowRightIcon size={15} />
            </Link>
          </div>
        </section>

        <SiteFooter />
      </PageBody>
    </>
  );
}

/** A small, decorative glimpse of the app next to the hero text (large screens only). */
function HeroPreview() {
  return (
    <div aria-hidden className="relative hidden h-[340px] lg:block">
      <div className="chat-float absolute right-2 top-0 w-[270px] rounded-2xl border border-line bg-panel p-4 shadow-pop">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accent text-accent-fg">
            <BotIcon size={13} />
          </span>
          My work plan
          <span className="ml-auto text-[10.5px] font-medium text-muted">from Sprint sync</span>
        </div>
        {[
          ["09:00", "Fix the Docker build cache", "high"],
          ["14:00", "Write the release notes", "medium"],
        ].map(([t, title, pr]) => (
          <div key={title} className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-line bg-panel-2 px-3 py-2">
            <span className="font-mono text-[10.5px] text-muted">{t}</span>
            <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{title}</span>
            <span className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${pr === "high" ? "bg-err/12 text-err" : "bg-warn/15 text-warn"}`}>{pr}</span>
          </div>
        ))}
      </div>
      <div className="chat-float absolute left-0 top-[150px] w-[250px] rounded-2xl border border-line bg-panel p-3.5 shadow-pop" style={{ animationDelay: "1.2s" }}>
        <div className="bubble-theirs w-fit rounded-2xl rounded-bl-md border border-line bg-panel px-3 py-1.5 text-[12px]">Pushed the fix, can you review?</div>
        <div className="bubble-mine ml-auto mt-2 w-fit rounded-2xl rounded-br-md px-3 py-1.5 text-[12px] text-accent-fg">On it! Opening a code room</div>
      </div>
      <div className="chat-float absolute bottom-0 right-8 flex items-center gap-3 rounded-2xl border border-line bg-panel px-4 py-3 shadow-pop" style={{ animationDelay: "2.4s" }}>
        <FlameIcon size={22} className="text-[#f97316]" />
        <div>
          <div className="text-[18px] font-bold leading-none">23 days</div>
          <div className="mt-1 text-[11px] text-muted">current streak</div>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ label, title }: { label: string; title: string }) {
  return (
    <div>
      <p className="font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-accent">{label}</p>
      <h2 className="mt-1.5 text-[22px] font-bold tracking-tight sm:text-[26px]">{title}</h2>
    </div>
  );
}
