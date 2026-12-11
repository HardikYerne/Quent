"use client";

import {
  CodeXmlIcon,
  MessageCircleIcon,
  SparklesIcon,
  UsersIcon,
  ActivityIcon,
  CornerDownLeftIcon,
  FlaskConicalIcon,
  FolderIcon,
  HouseIcon,
  InfoIcon,
  LibraryIcon,
  MapIcon,
  PenLineIcon,
  PlusIcon,
  SearchIcon,
  SunMoonIcon,
  WorkflowIcon,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { KINDS, useData, type EntryKind } from "@/lib/store";
import { ALL_TECH, getCategory } from "@/lib/catalog";
import { TECHNOLOGIES } from "@/lib/technologies";
import { openDialog, setPalette, setTheme, useUI } from "@/lib/ui";
import { KindIcon, TechIcon } from "./icons";

type Item = { id: string; group: string; label: string; hint?: string; icon: React.ReactNode; run: () => void };

const ic = (Icon: LucideIcon) => <Icon size={15} strokeWidth={1.75} />;

export function CommandPalette() {
  const { palette } = useUI();
  const router = useRouter();
  const { entries, workflows, roadmaps } = useData();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(!palette);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [palette]);

  useEffect(() => {
    if (palette) {
      setQ("");
      setActive(0);
    }
  }, [palette]);

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => {
      setPalette(false);
      router.push(href);
    };
    return [
      ...(Object.keys(KINDS) as EntryKind[]).map((k) => ({
        id: `new-${k}`,
        group: "Create",
        label: `New ${KINDS[k].toLowerCase()}`,
        icon: <PlusIcon size={15} />,
        run: () => openDialog({ type: "entry", defaults: { kind: k } }),
      })),
      { id: "new-wf", group: "Create", label: "New workflow", icon: ic(WorkflowIcon), run: () => openDialog({ type: "workflow" }) },
      { id: "new-rm", group: "Create", label: "New roadmap", icon: ic(MapIcon), run: () => openDialog({ type: "roadmap" }) },
      { id: "log", group: "Create", label: "Log today's contribution", icon: ic(PenLineIcon), run: go("/contributions#log") },
      {
        id: "theme",
        group: "Preferences",
        label: "Toggle developer / light mode",
        icon: ic(SunMoonIcon),
        run: () => {
          setTheme(document.documentElement.dataset.theme === "light" ? "dev" : "light");
          setPalette(false);
        },
      },
      { id: "p-home", group: "Go to", label: "Home", icon: ic(HouseIcon), run: go("/") },
      { id: "p-act", group: "Go to", label: "Activity", icon: ic(ActivityIcon), run: go("/contributions") },
      { id: "p-work", group: "Go to", label: "Work", icon: ic(FolderIcon), run: go("/projects") },
      { id: "p-wf", group: "Go to", label: "Workflows", icon: ic(WorkflowIcon), run: go("/workflows") },
      { id: "p-rm", group: "Go to", label: "Roadmaps", icon: ic(MapIcon), run: go("/roadmaps") },
      { id: "p-code", group: "Go to", label: "Code rooms", icon: ic(CodeXmlIcon), run: go("/code") },
      { id: "p-ai", group: "Go to", label: "Assistant", icon: ic(SparklesIcon), run: go("/assistant") },
      { id: "p-comm", group: "Go to", label: "Communities", icon: ic(UsersIcon), run: go("/communities") },
      { id: "p-chat", group: "Go to", label: "Chat", icon: ic(MessageCircleIcon), run: go("/chat") },
      { id: "p-lib", group: "Go to", label: "Library", icon: ic(LibraryIcon), run: go("/technologies") },
      { id: "p-labs", group: "Go to", label: "Labs", icon: ic(FlaskConicalIcon), run: go("/labs") },
      { id: "p-about", group: "Go to", label: "About Quant", icon: ic(InfoIcon), run: go("/about") },
      ...entries.map((e) => ({
        id: e.id,
        group: "Work",
        label: e.title,
        hint: KINDS[e.kind],
        icon: <KindIcon kind={e.kind} />,
        run: go(`/projects/${e.id}`),
      })),
      ...workflows.map((w) => ({ id: w.id, group: "Workflows", label: w.title, icon: ic(WorkflowIcon), run: go(`/workflows/${w.id}`) })),
      ...roadmaps.map((r) => ({ id: r.id, group: "Roadmaps", label: r.title, icon: ic(MapIcon), run: go(`/roadmaps/${r.id}`) })),
      ...TECHNOLOGIES.map((t) => ({
        id: t.slug,
        group: "Technologies",
        label: t.name,
        hint: t.category,
        icon: <TechIcon slug={t.slug} />,
        run: go(`/${t.slug}`),
      })),
      ...ALL_TECH.filter((t) => !TECHNOLOGIES.some((s) => s.slug === t.slug)).map((t) => ({
        id: `cat-${t.slug}`,
        group: "Technologies",
        label: t.name,
        hint: getCategory(t.categories[0])?.name,
        icon: <TechIcon slug={t.slug} />,
        run: go(`/t/${t.slug}`),
      })),
    ];
  }, [entries, workflows, roadmaps, router]);

  const query = q.trim().toLowerCase();
  const shown = query
    ? items.filter((i) => `${i.label} ${i.hint ?? ""} ${i.group}`.toLowerCase().includes(query))
    : items.filter((i) => !["Technologies", "Workflows", "Roadmaps"].includes(i.group));
  const visible = query ? shown.slice(0, 60) : shown.slice(0, 22);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!palette) return null;

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, visible.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      visible[active]?.run();
    } else if (e.key === "Escape") {
      setPalette(false);
    }
  }

  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-overlay p-4 pt-[12vh]" onMouseDown={() => setPalette(false)}>
      <div
        className="menu-enter w-full max-w-xl overflow-hidden rounded-xl border border-line bg-panel shadow-pop"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex h-12 items-center gap-2.5 border-b border-line px-4">
          <SearchIcon size={16} className="text-faint" />
          <input
            autoFocus
            className="flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
            placeholder="Type a command or search…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
          />
          <span className="kbd">Esc</span>
        </div>
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-1.5">
          {visible.length === 0 && <div className="px-3 py-8 text-center text-[13px] text-muted">No results for “{q}”</div>}
          {visible.map((it, i) => {
            const header = it.group !== lastGroup;
            lastGroup = it.group;
            return (
              <div key={it.group + it.id}>
                {header && <div className="px-2.5 pb-1 pt-2.5 text-[11px] font-medium text-faint">{it.group}</div>}
                <button
                  data-idx={i}
                  onMouseMove={() => setActive(i)}
                  onClick={it.run}
                  className={`flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] ${
                    i === active ? "bg-hover text-fg" : "text-muted"
                  }`}
                >
                  {it.icon}
                  <span className="truncate text-fg">{it.label}</span>
                  {it.hint && <span className="truncate text-xs text-faint">{it.hint}</span>}
                  {i === active && <CornerDownLeftIcon size={13} className="ml-auto shrink-0 text-faint" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
