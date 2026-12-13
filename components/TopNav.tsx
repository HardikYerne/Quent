"use client";

import {
  ActivityIcon,
  GlobeIcon,
  GraduationCapIcon,
  HammerIcon,
  HouseIcon,
  InfoIcon,
  MessagesSquareIcon,
  SettingsIcon,
  UsersIcon,
  CodeXmlIcon,
  SparklesIcon,
  ArrowRightIcon,
  BoxIcon,
  FlameIcon,
  FlaskConicalIcon,
  FolderIcon,
  LibraryIcon,
  ListChecksIcon,
  MapIcon,
  MenuIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  SunIcon,
  WorkflowIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useData, useHydrated } from "@/lib/store";
import { streakStats } from "@/lib/streak";
import { ALL_TECH } from "@/lib/catalog";
import { TECHNOLOGIES, type Technology } from "@/lib/technologies";
import { useMe } from "@/lib/me";
import { openDialog, setPalette, setSidebar, setTheme, useTheme, useUI } from "@/lib/ui";
import { timeAgo } from "@/lib/dates";
import { TechIcon } from "./icons";
import { Logo } from "./Logo";
import { NavArt, TechArt, type ArtKind } from "./NavArt";
import { ChatLink, NotificationBell, SyncDot, UserMenu } from "./NavUser";

type MenuItem = { href: string; label: string; description: string; icon: LucideIcon; art: ArtKind };

const BUILD: MenuItem[] = [
  { href: "/projects", label: "Work", description: "Projects, mini projects, topics, notes", icon: FolderIcon, art: "work" },
  { href: "/workflows", label: "Workflows", description: "Visual pipelines you can run", icon: WorkflowIcon, art: "workflows" },
  { href: "/roadmaps", label: "Roadmaps", description: "Phased plans with progress", icon: MapIcon, art: "roadmaps" },
  { href: "/code", label: "Code rooms", description: "Live coding together", icon: CodeXmlIcon, art: "code" },
  { href: "/assistant", label: "Assistant", description: "Your private AI helper", icon: SparklesIcon, art: "assistant" },
];

const LEARN: MenuItem[] = [
  { href: "/technologies", label: "Library", description: "All technology spaces", icon: LibraryIcon, art: "library" },
  { href: "/labs", label: "Labs", description: "Interactive simulations", icon: FlaskConicalIcon, art: "labs" },
  { href: "/dsa", label: "DSA Patterns", description: "LeetCode problems by pattern", icon: ListChecksIcon, art: "library" },
];

/** Pixel-style chevron, drawn from five 2px squares. */
function PixelChevron({ open }: { open: boolean }) {
  return (
    <svg width="10" height="6" viewBox="0 0 10 6" className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden>
      {[
        [0, 0],
        [8, 0],
        [2, 2],
        [6, 2],
        [4, 4],
      ].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="2" height="2" fill="currentColor" />
      ))}
    </svg>
  );
}

const ITEM =
  "flex h-10 items-center gap-2 rounded-xl px-3 font-mono text-[13px] font-medium uppercase tracking-[0.04em] transition-all";
/** Nav labels: icons alone on narrower laptops (tooltip on hover), icon + label from 1280px. */
const LABEL = "hidden xl:inline";

function NavItem({ href, label, icon: Icon, active }: { href: string; label: string; icon: LucideIcon; active: boolean }) {
  return (
    <Link href={href} className={`${ITEM} ${active ? ACTIVE : IDLE}`} title={label} aria-label={label}>
      <Icon size={15} strokeWidth={active ? 2.25 : 1.9} className={active ? "text-accent" : ""} />
      <span className={LABEL}>{label}</span>
    </Link>
  );
}
const ACTIVE =
  "bg-hover text-fg shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_var(--border),inset_0_1px_0_rgb(255_255_255/0.06)]";
const IDLE = "text-fg/80 hover:text-fg hover:bg-hover";

function Dropdown({ label, icon: Icon, active, children }: { label: string; icon: LucideIcon; active: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [arrowX, setArrowX] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const path = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [path]);

  // Stay mounted while the close animation plays.
  useEffect(() => {
    if (open) {
      setMounted(true);
      const nav = ref.current?.closest("nav");
      const b = btn.current?.getBoundingClientRect();
      if (nav && b) setArrowX(b.left + b.width / 2 - nav.getBoundingClientRect().left);
      return;
    }
    const t = setTimeout(() => setMounted(false), 160);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    // Not `relative`: the panel is positioned against the whole nav bar (a full-width mega menu).
    <div
      ref={ref}
      onMouseEnter={() => {
        clearTimeout(timer.current);
        setOpen(true);
      }}
      onMouseLeave={() => {
        timer.current = setTimeout(() => setOpen(false), 160);
      }}
    >
      <button
        ref={btn}
        className={`${ITEM} ${active || open ? ACTIVE : IDLE}`}
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon size={15} strokeWidth={active || open ? 2.25 : 1.9} className={active || open ? "text-accent" : ""} />
        <span className={LABEL}>{label}</span>
        <PixelChevron open={open} />
      </button>
      {mounted && (
        <div className="absolute inset-x-0 top-full z-50 pt-3">
          <div className={`${open ? "menu-enter" : "menu-exit"} relative rounded-2xl border border-line-strong bg-panel p-3 shadow-pop`}>
            <span
              className="absolute -top-[7px] h-3.5 w-3.5 -translate-x-1/2 rotate-45 rounded-tl-[3px] border-l border-t border-line-strong bg-panel"
              style={{ left: arrowX }}
            />
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

/** Size the preview cards are designed at; they are zoomed up to fill the panel. */
const SHOT_W = 400;
const SHOT_H = 290;
const PREVIEW_W = 560;

/** The single large preview beside a menu; re-animates when the hovered option changes. */
function ArtPanel({ id, title, text, href, children }: { id: string; title: string; text: string; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group/art flex flex-col overflow-hidden rounded-xl border border-line bg-panel-2" style={{ width: PREVIEW_W }}>
      <div key={id} className="art-swap overflow-hidden">
        <div style={{ width: SHOT_W, height: SHOT_H, zoom: PREVIEW_W / SHOT_W }}>{children}</div>
      </div>
      <div key={id + "-t"} className="art-swap flex items-center gap-3 border-t border-line bg-panel px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold">{title}</div>
          <div className="truncate text-[13px] text-muted">{text}</div>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-accent">
          Open <ArrowRightIcon size={14} className="transition-transform group-hover/art:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

function SectionLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-2.5 pb-1.5">
      <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-faint">{children}</span>
      {right}
    </div>
  );
}

const QUICK: { label: string; icon: LucideIcon; run: () => void }[] = [
  { label: "New project", icon: FolderIcon, run: () => openDialog({ type: "entry", defaults: { kind: "project" } }) },
  { label: "Mini project", icon: BoxIcon, run: () => openDialog({ type: "entry", defaults: { kind: "mini-project" } }) },
  { label: "New workflow", icon: WorkflowIcon, run: () => openDialog({ type: "workflow" }) },
  { label: "New roadmap", icon: MapIcon, run: () => openDialog({ type: "roadmap" }) },
];

function BuildMenu({ is }: { is: (href: string) => boolean }) {
  const [hover, setHover] = useState<MenuItem>(BUILD.find((i) => is(i.href)) ?? BUILD[0]);
  const { entries } = useData();
  const recent = [...entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  return (
    <div className="flex gap-3">
      <div className="stagger flex min-w-0 flex-1 flex-col gap-3 py-1">
        <div>
          <SectionLabel>Build</SectionLabel>
          <div className="flex flex-col gap-0.5">
            {BUILD.map((i) => (
              <MenuLink key={i.href} item={i} active={is(i.href)} highlighted={hover.href === i.href} onHover={() => setHover(i)} />
            ))}
          </div>
        </div>
        <div>
          <SectionLabel>Quick create</SectionLabel>
          <div className="grid grid-cols-2 gap-1.5 px-1">
            {QUICK.map((q) => (
              <button
                key={q.label}
                onClick={q.run}
                className="flex h-10 items-center gap-2 rounded-lg border border-line bg-panel-2 px-3 text-[13px] font-medium transition-colors hover:border-accent hover:text-accent"
              >
                <q.icon size={15} className="text-accent" />
                {q.label}
                <PlusIcon size={14} className="ml-auto text-faint" />
              </button>
            ))}
          </div>
        </div>
        <div>
          <SectionLabel right={<Link href="/projects" className="text-[12px] font-medium text-accent hover:underline">View all →</Link>}>
            Jump back in
          </SectionLabel>
          {recent.length ? (
            <div className="flex flex-col">
              {recent.map((e) => (
                <Link key={e.id} href={`/projects/${e.id}`} className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] hover:bg-hover">
                  <TechIcon slug={e.tech} size={14} className="text-muted" />
                  <span className="min-w-0 flex-1 truncate">{e.title}</span>
                  <span className="text-[11.5px] text-faint">{timeAgo(e.updatedAt)}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="px-2.5 text-[12.5px] text-muted">Nothing yet. Your latest work will show here.</p>
          )}
        </div>
      </div>
      <ArtPanel id={hover.href} title={hover.label} text={hover.description} href={hover.href}>
        <NavArt kind={hover.art} />
      </ArtPanel>
    </div>
  );
}

function LearnMenu({ is }: { is: (href: string) => boolean }) {
  const [hover, setHover] = useState<MenuItem | Technology>(LEARN[0]);
  const isTech = "slug" in hover;
  return (
    <div className="flex gap-3">
      <div className="stagger flex min-w-0 flex-1 flex-col gap-3 py-1">
        <div>
          <SectionLabel>Learn</SectionLabel>
          <div className="grid grid-cols-2 gap-0.5">
            {LEARN.map((i) => (
              <MenuLink key={i.href} item={i} active={is(i.href)} highlighted={!isTech && hover.href === i.href} onHover={() => setHover(i)} />
            ))}
          </div>
        </div>
        <div>
          <SectionLabel
            right={
              <Link href="/technologies" className="text-[12px] font-medium text-accent hover:underline">
                All {ALL_TECH.length} technologies →
              </Link>
            }
          >
            Learning spaces
          </SectionLabel>
          <div className="grid grid-cols-2 gap-0.5">
            {TECHNOLOGIES.map((t) => {
              const on = isTech && hover.slug === t.slug;
              return (
                <Link
                  key={t.slug}
                  href={`/${t.slug}`}
                  onMouseEnter={() => setHover(t)}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors ${
                    on || is(`/${t.slug}`) ? "bg-hover" : "hover:bg-hover"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      on ? "border-accent bg-accent text-accent-fg" : "border-line bg-panel-2 text-accent"
                    }`}
                  >
                    <TechIcon slug={t.slug} size={15} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold">{t.name}</span>
                    <span className="block truncate text-[11.5px] text-muted">{t.topics.length} topics{t.labReady ? " · Lab" : ""}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
      {isTech ? (
        <ArtPanel id={hover.slug} title={hover.name} text={hover.summary} href={`/${hover.slug}`}>
          <TechArt tech={hover} />
        </ArtPanel>
      ) : (
        <ArtPanel id={hover.href} title={hover.label} text={hover.description} href={hover.href}>
          <NavArt kind={hover.art} />
        </ArtPanel>
      )}
    </div>
  );
}

function MenuLink({
  item,
  active,
  highlighted,
  onHover,
}: {
  item: MenuItem;
  active: boolean;
  highlighted?: boolean;
  onHover?: () => void;
}) {
  return (
    <Link
      href={item.href}
      onMouseEnter={onHover}
      className={`group flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-hover ${highlighted || active ? "bg-hover" : ""}`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-all duration-200 ${
          highlighted ? "scale-105 border-accent bg-accent text-accent-fg" : "border-line bg-panel-2 text-accent"
        }`}
      >
        <item.icon size={17} strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold">{item.label}</span>
        <span className="block truncate text-[12.5px] text-muted">{item.description}</span>
      </span>
    </Link>
  );
}

export function TopNav() {
  const path = usePathname();
  const { sidebar: mobileOpen } = useUI();
  const { contributions } = useData();
  const hydrated = useHydrated();
  const theme = useTheme();
  const me = useMe();
  const s = streakStats(contributions);

  useEffect(() => setSidebar(false), [path]);

  const is = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  const buildActive = BUILD.some((i) => is(i.href));
  const learnActive = LEARN.some((i) => is(i.href)) || TECHNOLOGIES.some((t) => is(`/${t.slug}`));

  return (
    <div className="relative z-40 shrink-0 px-3 pt-3 lg:px-8">
      <nav className="relative mx-auto flex h-14 max-w-6xl items-center gap-1 rounded-2xl bg-panel px-2 shadow-pop sm:px-3 ring-1 ring-line lg:pl-5">
        <Link href="/" className="mr-auto shrink-0">
          <Logo />
        </Link>

        {/* Desktop */}
        <div className="hidden items-center gap-1 lg:flex">
          <NavItem href="/" label="Home" icon={HouseIcon} active={is("/")} />
          <NavItem href="/contributions" label="Activity" icon={ActivityIcon} active={is("/contributions")} />
          <Dropdown label="Build" icon={HammerIcon} active={buildActive}>
            <BuildMenu is={is} />
          </Dropdown>
          <Dropdown label="Learn" icon={GraduationCapIcon} active={learnActive}>
            <LearnMenu is={is} />
          </Dropdown>
          <NavItem href="/people" label="People" icon={UsersIcon} active={is("/people") || path.startsWith("/u/")} />
          <NavItem href="/communities" label="Communities" icon={GlobeIcon} active={is("/communities")} />
          <button className={`${ITEM} ${IDLE}`} onClick={() => setPalette(true)} title="Search (Ctrl K)" aria-label="Search">
            <SearchIcon size={15} strokeWidth={1.9} />
            <span className="kbd hidden normal-case 2xl:inline">Ctrl K</span>
          </button>
        </div>

        <div className="ml-2 flex items-center gap-0.5 lg:ml-3 lg:border-l lg:border-line lg:pl-2">
          <SyncDot />
          {me !== null && (
            <Link
              href="/contributions"
              title={s.activeToday ? "You contributed today" : s.atRisk ? "Log something today to keep your streak" : "Start a streak"}
              className="flex h-9 items-center gap-1 rounded-xl px-2 font-mono sm:px-2.5 text-[13px] font-semibold transition-colors hover:bg-hover"
            >
              <FlameIcon
                size={15}
                className={s.activeToday ? "text-accent" : s.atRisk ? "text-warn" : "text-faint"}
                fill={s.activeToday ? "currentColor" : "none"}
              />
              {hydrated ? s.current : "–"}
            </Link>
          )}
          <button
            className="flex h-9 w-9 items-center justify-center rounded-xl text-fg/80 transition-colors hover:bg-hover hover:text-fg"
            onClick={() => setTheme(theme === "light" ? "dev" : "light")}
            title={theme === "light" ? "Switch to Developer mode" : "Switch to Light mode"}
          >
            {theme === "light" ? <MoonIcon size={16} /> : <SunIcon size={16} />}
          </button>
          <ChatLink />
          <NotificationBell />
          <button className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-hover lg:hidden" onClick={() => setPalette(true)} aria-label="Search">
            <SearchIcon size={16} />
          </button>
          <button
            className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-hover lg:hidden"
            onClick={() => setSidebar(!mobileOpen)}
            aria-label="Menu"
          >
            {mobileOpen ? <XIcon size={17} /> : <MenuIcon size={17} />}
          </button>
          <UserMenu />
        </div>
      </nav>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="menu-enter absolute inset-x-3 top-full z-50 mt-2 max-h-[75vh] overflow-y-auto rounded-2xl border border-line bg-panel p-2 shadow-pop lg:hidden">
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
            {[
              { href: "/", label: "Home", icon: HouseIcon },
              { href: "/contributions", label: "Activity", icon: ActivityIcon },
              { href: "/people", label: "People", icon: UsersIcon },
              { href: "/communities", label: "Communities", icon: GlobeIcon },
              { href: "/chat", label: "Chat", icon: MessagesSquareIcon },
              { href: "/settings", label: "Settings", icon: SettingsIcon },
              { href: "/about", label: "About", icon: InfoIcon },
            ].map((l) => (
              <Link key={l.href} href={l.href} className={`${ITEM} ${is(l.href) ? ACTIVE : IDLE}`}>
                <l.icon size={15} className={is(l.href) ? "text-accent" : "text-muted"} />
                {l.label}
              </Link>
            ))}
          </div>
          <div className="mx-4 mb-1 mt-3 font-mono text-[10px] uppercase tracking-wider text-faint">Build</div>
          {BUILD.map((i) => (
            <MenuLink key={i.href} item={i} active={is(i.href)} />
          ))}
          <div className="mx-4 mb-1 mt-3 font-mono text-[10px] uppercase tracking-wider text-faint">Learn</div>
          {LEARN.map((i) => (
            <MenuLink key={i.href} item={i} active={is(i.href)} />
          ))}
          <div className="grid grid-cols-2 px-1 pt-1">
            {TECHNOLOGIES.map((t) => (
              <Link key={t.slug} href={`/${t.slug}`} className="flex h-9 items-center gap-2 rounded-lg px-2 text-[13px] text-muted hover:bg-hover hover:text-fg">
                <TechIcon slug={t.slug} size={14} /> {t.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
