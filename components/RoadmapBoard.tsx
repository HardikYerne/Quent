"use client";

import { CheckIcon, FlagIcon, GripVerticalIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deleteRoadmap, saveRoadmap, uid, useData, type Roadmap, type RoadmapItem } from "@/lib/store";
import { Progress } from "./icons";
import { PageHeader } from "./PageHeader";

type DropTarget = { phaseId: string; beforeId: string | null } | null;

export function RoadmapBoard({ roadmap }: { roadmap: Roadmap }) {
  const router = useRouter();
  const { entries } = useData();
  const [title, setTitle] = useState(roadmap.title);
  const [description, setDescription] = useState(roadmap.description);
  const [phases, setPhases] = useState(roadmap.phases);
  const [items, setItems] = useState(roadmap.items);
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<DropTarget>(null);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => saveRoadmap(roadmap.id, { title: title.trim() || "Untitled roadmap", description, phases, items }), 300);
    return () => clearTimeout(t);
  }, [title, description, phases, items, roadmap.id]);

  const done = items.filter((i) => i.done).length;
  const linked = entries.find((e) => e.id === roadmap.entryId);

  const patchItem = (id: string, patch: Partial<RoadmapItem>) => setItems((xs) => xs.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  function move(id: string, phaseId: string, beforeId: string | null) {
    if (id === beforeId) return;
    setItems((prev) => {
      const it = prev.find((i) => i.id === id);
      if (!it) return prev;
      const rest = prev.filter((i) => i.id !== id);
      let idx = beforeId ? rest.findIndex((i) => i.id === beforeId) : -1;
      if (idx < 0) {
        const last = rest.map((i) => i.phaseId).lastIndexOf(phaseId);
        idx = last < 0 ? rest.length : last + 1;
      }
      rest.splice(idx, 0, { ...it, phaseId });
      return rest;
    });
  }

  function onDragOver(e: React.DragEvent, phaseId: string) {
    if (!dragId) return;
    e.preventDefault();
    const els = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[data-item]")];
    const before = els.find((el) => {
      const r = el.getBoundingClientRect();
      return e.clientY < r.top + r.height / 2;
    });
    const beforeId = before?.dataset.item ?? null;
    if (drop?.phaseId !== phaseId || drop.beforeId !== beforeId) setDrop({ phaseId, beforeId });
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    if (dragId && drop) move(dragId, drop.phaseId, drop.beforeId);
    setDragId(null);
    setDrop(null);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader wide crumbs={[{ label: "Roadmaps", href: "/roadmaps" }, { label: title || "Untitled roadmap" }]}>
        <span className="hidden font-mono text-xs text-muted sm:inline">
          {done}/{items.length} done
        </span>
        <button
          className="icon-btn"
          title="Delete roadmap"
          onClick={() => {
            if (!confirm(`Delete roadmap “${title}”?`)) return;
            deleteRoadmap(roadmap.id);
            router.push("/roadmaps");
          }}
        >
          <Trash2Icon size={14} />
        </button>
      </PageHeader>

      <div className="border-b border-line px-4 py-5 lg:px-8">
        <input
          className="w-full bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-faint"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Roadmap name"
        />
        <input
          className="mt-1 w-full bg-transparent text-[13px] text-muted outline-none placeholder:text-faint"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add a description…"
        />
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]">
          <div className="flex w-64 items-center gap-3">
            <Progress value={items.length ? done / items.length : 0} className="flex-1" />
            <span className="font-mono text-xs text-muted">{items.length ? Math.round((done / items.length) * 100) : 0}%</span>
          </div>
          <span className="text-muted">
            {phases.length} phases · {items.length} items
          </span>
          {linked && (
            <Link href={`/projects/${linked.id}`} className="flex items-center gap-1.5 text-muted hover:text-accent">
              <FlagIcon size={13} /> {linked.title}
            </Link>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-4 lg:px-8" onDragEnd={() => (setDragId(null), setDrop(null))}>
        {phases.map((phase, pi) => {
          const its = items.filter((i) => i.phaseId === phase.id);
          const pd = its.filter((i) => i.done).length;
          const complete = its.length > 0 && pd === its.length;
          return (
            <section
              key={phase.id}
              onDragOver={(e) => onDragOver(e, phase.id)}
              onDrop={onDrop}
              className={`flex max-h-full w-72 shrink-0 flex-col rounded-xl border bg-panel-2 transition-colors ${
                drop?.phaseId === phase.id ? "border-accent/60" : "border-line"
              }`}
            >
              <header className="group flex items-center gap-2 px-3 pt-3">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${
                    complete ? "border-ok bg-ok text-panel" : "border-line-strong text-muted"
                  }`}
                >
                  {complete ? <CheckIcon size={11} strokeWidth={3} /> : pi + 1}
                </span>
                <input
                  className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold outline-none"
                  value={phase.title}
                  onChange={(e) => setPhases((ps) => ps.map((p) => (p.id === phase.id ? { ...p, title: e.target.value } : p)))}
                />
                <span className="font-mono text-[11px] text-faint">
                  {pd}/{its.length}
                </span>
                <button
                  className="icon-btn h-6 w-6 opacity-0 group-hover:opacity-100"
                  title="Delete phase"
                  onClick={() => {
                    if (its.length && !confirm(`Delete “${phase.title}” and its ${its.length} items?`)) return;
                    setPhases((ps) => ps.filter((p) => p.id !== phase.id));
                    setItems((xs) => xs.filter((i) => i.phaseId !== phase.id));
                  }}
                >
                  <XIcon size={13} />
                </button>
              </header>
              <Progress value={its.length ? pd / its.length : 0} className="mx-3 mb-2 mt-2.5 h-1" />

              <div className="flex min-h-10 flex-col gap-1.5 overflow-y-auto px-2 pb-2">
                {its.map((item) => (
                  <div key={item.id}>
                    {drop?.phaseId === phase.id && drop.beforeId === item.id && <div className="mb-1.5 h-0.5 rounded bg-accent" />}
                    <ItemCard
                      item={item}
                      dragging={dragId === item.id}
                      onDragStart={() => setDragId(item.id)}
                      onToggle={() => patchItem(item.id, { done: !item.done })}
                      onRename={(t) => patchItem(item.id, { title: t })}
                      onDelete={() => setItems((xs) => xs.filter((i) => i.id !== item.id))}
                    />
                  </div>
                ))}
                {drop?.phaseId === phase.id && drop.beforeId === null && dragId && <div className="h-0.5 rounded bg-accent" />}
                <AddItem onAdd={(t) => setItems((xs) => [...xs, { id: uid(), phaseId: phase.id, title: t, done: false }])} />
              </div>
            </section>
          );
        })}

        <button
          className="flex h-11 w-72 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-strong text-[13px] text-muted transition-colors hover:border-accent hover:text-fg"
          onClick={() => setPhases((ps) => [...ps, { id: uid(), title: `Phase ${ps.length + 1}` }])}
        >
          <PlusIcon size={14} /> Add phase
        </button>
      </div>
    </div>
  );
}

function ItemCard({
  item,
  dragging,
  onDragStart,
  onToggle,
  onRename,
  onDelete,
}: {
  item: RoadmapItem;
  dragging: boolean;
  onDragStart: () => void;
  onToggle: () => void;
  onRename: (t: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.title);

  return (
    <div
      data-item={item.id}
      draggable={!editing}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      className={`group flex items-start gap-2 rounded-lg border border-line bg-panel px-2.5 py-2 shadow-sm transition-opacity ${
        dragging ? "opacity-40" : ""
      }`}
    >
      <button
        onClick={onToggle}
        className={`mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
          item.done ? "border-ok bg-ok text-panel" : "border-line-strong hover:border-accent"
        }`}
        aria-label={item.done ? "Mark as not done" : "Mark as done"}
      >
        {item.done && <CheckIcon size={11} strokeWidth={3} />}
      </button>
      {editing ? (
        <input
          autoFocus
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            setEditing(false);
            if (text.trim()) onRename(text.trim());
            else setText(item.title);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") {
              setText(item.title);
              setEditing(false);
            }
          }}
        />
      ) : (
        <span
          onClick={() => setEditing(true)}
          className={`min-w-0 flex-1 cursor-text text-[13px] leading-snug ${item.done ? "text-muted line-through decoration-faint" : ""}`}
        >
          {item.title}
        </span>
      )}
      <button className="text-faint opacity-0 transition-opacity hover:text-err group-hover:opacity-100" onClick={onDelete} aria-label="Delete item">
        <Trash2Icon size={13} />
      </button>
      <GripVerticalIcon size={13} className="shrink-0 cursor-grab text-faint opacity-0 group-hover:opacity-100" />
    </div>
  );
}

function AddItem({ onAdd }: { onAdd: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  if (!open)
    return (
      <button className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted hover:bg-hover hover:text-fg" onClick={() => setOpen(true)}>
        <PlusIcon size={13} /> Add item
      </button>
    );
  return (
    <input
      autoFocus
      className="input"
      placeholder="Item name, Enter to add"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        if (text.trim()) onAdd(text.trim());
        setText("");
        setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && text.trim()) {
          onAdd(text.trim());
          setText("");
        }
        if (e.key === "Escape") {
          setText("");
          setOpen(false);
        }
      }}
    />
  );
}
