"use client";

import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ALL_TECH, getCategory } from "@/lib/catalog";
import { OTHER_TECH, TECHNOLOGIES, techName } from "@/lib/technologies";
import { TechIcon } from "./icons";

type Option = { slug: string; name: string; hint: string; group: string };

const OPTIONS: Option[] = [
  ...TECHNOLOGIES.map((t) => ({ slug: t.slug, name: t.name, hint: "Learning space", group: "Learning spaces" })),
  ...ALL_TECH.filter((t) => !TECHNOLOGIES.some((s) => s.slug === t.slug)).map((t) => ({
    slug: t.slug,
    name: t.name,
    hint: getCategory(t.categories[0])?.name ?? "",
    group: "All technologies",
  })),
  { slug: OTHER_TECH.slug, name: OTHER_TECH.name, hint: "Not tied to one technology", group: "Other" },
];

/** Searchable picker over the learning spaces and every catalog technology. */
export function TechPicker({ value, onChange, placeholder = "Choose a technology" }: { value: string; onChange: (slug: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = query
      ? OPTIONS.filter((o) => o.name.toLowerCase().includes(query) || o.hint.toLowerCase().includes(query)).sort(
          (a, b) => Number(!a.name.toLowerCase().startsWith(query)) - Number(!b.name.toLowerCase().startsWith(query)),
        )
      : OPTIONS;
    return list.slice(0, 80);
  }, [q]);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setActive(0);
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);
  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function pick(slug: string) {
    onChange(slug);
    setOpen(false);
  }

  let lastGroup = "";
  return (
    <div ref={ref} className="relative">
      <button type="button" className="input flex items-center gap-2 text-left" onClick={() => setOpen((o) => !o)}>
        {value ? <TechIcon slug={value} size={14} className="shrink-0 text-accent" /> : <SearchIcon size={14} className="shrink-0 text-faint" />}
        <span className={`flex-1 truncate ${value ? "" : "text-muted"}`}>{value ? techName(value) : placeholder}</span>
        <ChevronDownIcon size={14} className="text-faint" />
      </button>
      {open && (
        <div className="menu-enter absolute left-0 top-full z-50 mt-1.5 w-72 overflow-hidden rounded-xl border border-line bg-panel shadow-pop">
          <div className="flex items-center gap-2 border-b border-line px-3">
            <SearchIcon size={14} className="text-faint" />
            <input
              autoFocus
              className="h-10 flex-1 bg-transparent text-[13px] outline-none placeholder:text-faint"
              placeholder={`Search ${OPTIONS.length - 1} technologies…`}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, shown.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (shown[active]) pick(shown[active].slug);
                } else if (e.key === "Escape") {
                  e.stopPropagation();
                  setOpen(false);
                }
              }}
            />
          </div>
          <div ref={listRef} className="max-h-72 overflow-y-auto p-1">
            {shown.length === 0 && <div className="px-3 py-6 text-center text-xs text-muted">No technology matches “{q}”</div>}
            {shown.map((o, i) => {
              const header = !q && o.group !== lastGroup;
              lastGroup = o.group;
              return (
                <div key={o.slug}>
                  {header && <div className="px-2.5 pb-1 pt-2 text-[10.5px] font-medium uppercase tracking-wider text-faint">{o.group}</div>}
                  <button
                    type="button"
                    data-i={i}
                    onMouseMove={() => setActive(i)}
                    onClick={() => pick(o.slug)}
                    className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] ${i === active ? "bg-hover" : ""}`}
                  >
                    <TechIcon slug={o.slug} size={14} className="shrink-0 text-muted" />
                    <span className="truncate">{o.name}</span>
                    <span className="ml-auto truncate text-[11px] text-faint">{o.hint}</span>
                    {o.slug === value && <CheckIcon size={13} className="shrink-0 text-accent" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
