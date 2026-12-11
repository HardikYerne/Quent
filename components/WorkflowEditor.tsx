"use client";

import {
  FlagIcon,
  MaximizeIcon,
  MinusIcon,
  PlayIcon,
  PlusIcon,
  RocketIcon,
  ShieldCheckIcon,
  SquareIcon,
  StickyNoteIcon,
  Trash2Icon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  deleteWorkflow,
  NODE_TYPES,
  saveWorkflow,
  uid,
  useData,
  type NodeType,
  type WfEdge,
  type WfNode,
  type Workflow,
} from "@/lib/store";
import { toast } from "@/lib/ui";
import { PageHeader } from "./PageHeader";

const W = 188;
const H = 64;
const SNAP = 10;

export const NODE_STYLE: Record<NodeType, { icon: LucideIcon; tint: string }> = {
  trigger: { icon: ZapIcon, tint: "text-accent" },
  step: { icon: SquareIcon, tint: "text-sky-500" },
  check: { icon: ShieldCheckIcon, tint: "text-amber-500" },
  deploy: { icon: RocketIcon, tint: "text-emerald-500" },
  note: { icon: StickyNoteIcon, tint: "text-faint" },
};

type Selection = { kind: "node" | "edge"; id: string } | null;
type RunState = Record<string, "running" | "done">;

export function edgePath(a: { x: number; y: number }, b: { x: number; y: number }) {
  const x1 = a.x + W;
  const y1 = a.y + H / 2;
  const x2 = b.x;
  const y2 = b.y + H / 2;
  const dx = Math.max(40, Math.abs(x2 - x1) / 2);
  return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
}

/** Kahn's algorithm, grouped into levels; nodes inside cycles are appended at the end. */
function levels(nodes: WfNode[], edges: WfEdge[]): string[][] {
  const ids = nodes.filter((n) => n.type !== "note").map((n) => n.id);
  const indeg = new Map(ids.map((id) => [id, 0]));
  edges.forEach((e) => indeg.has(e.to) && indeg.has(e.from) && indeg.set(e.to, indeg.get(e.to)! + 1));
  const out: string[][] = [];
  const seen = new Set<string>();
  let frontier = ids.filter((id) => indeg.get(id) === 0);
  while (frontier.length) {
    out.push(frontier);
    frontier.forEach((id) => seen.add(id));
    const next: string[] = [];
    for (const id of frontier) {
      for (const e of edges.filter((e) => e.from === id && indeg.has(e.to))) {
        indeg.set(e.to, indeg.get(e.to)! - 1);
        if (indeg.get(e.to) === 0) next.push(e.to);
      }
    }
    frontier = next;
  }
  const rest = ids.filter((id) => !seen.has(id));
  if (rest.length) out.push(rest);
  return out;
}

export function WorkflowEditor({ workflow }: { workflow: Workflow }) {
  const router = useRouter();
  const { entries } = useData();
  const [title, setTitle] = useState(workflow.title);
  const [nodes, setNodes] = useState(workflow.nodes);
  const [edges, setEdges] = useState(workflow.edges);
  const [sel, setSel] = useState<Selection>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [wire, setWire] = useState<{ from: string; x: number; y: number } | null>(null);
  const [run, setRun] = useState<RunState>({});
  const [running, setRunning] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const view = useRef({ pan, zoom });
  view.current = { pan, zoom };
  const runTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const labelRef = useRef<HTMLInputElement>(null);
  const byIdRef = useRef(new Map<string, WfNode>());

  /* ---------- persistence (debounced) ---------- */
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => saveWorkflow(workflow.id, { title: title.trim() || "Untitled workflow", nodes, edges }), 400);
    return () => clearTimeout(t);
  }, [title, nodes, edges, workflow.id]);

  /* ---------- coordinates ---------- */
  const toWorld = useCallback((cx: number, cy: number) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const { pan, zoom } = view.current;
    return { x: (cx - r.left - pan.x) / zoom, y: (cy - r.top - pan.y) / zoom };
  }, []);

  function fit() {
    const el = canvasRef.current;
    if (!el || nodes.length === 0) return;
    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxX = Math.max(...nodes.map((n) => n.x + W));
    const maxY = Math.max(...nodes.map((n) => n.y + H));
    const pad = 60;
    const z = Math.min(1.25, Math.max(0.4, Math.min((el.clientWidth - pad * 2) / (maxX - minX), (el.clientHeight - pad * 2) / (maxY - minY))));
    setZoom(z);
    setPan({
      x: (el.clientWidth - (maxX - minX) * z) / 2 - minX * z,
      y: (el.clientHeight - (maxY - minY) * z) / 2 - minY * z,
    });
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => fit(), []);

  function zoomAt(factor: number, cx?: number, cy?: number) {
    const el = canvasRef.current!;
    const r = el.getBoundingClientRect();
    const px = cx !== undefined ? cx - r.left : el.clientWidth / 2;
    const py = cy !== undefined ? cy - r.top : el.clientHeight / 2;
    const { pan, zoom } = view.current;
    const z = Math.min(2, Math.max(0.3, zoom * factor));
    setPan({ x: px - ((px - pan.x) * z) / zoom, y: py - ((py - pan.y) * z) / zoom });
    setZoom(z);
  }

  useEffect(() => {
    const el = canvasRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY);
      else setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  /* ---------- pointer interactions ---------- */
  function drag(onMove: (e: PointerEvent) => void, onUp?: (e: PointerEvent) => void) {
    const up = (e: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", up);
      onUp?.(e);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", up);
  }

  function startPan(e: React.PointerEvent) {
    if (e.button !== 0) return;
    setSel(null);
    const start = { x: e.clientX, y: e.clientY, pan: view.current.pan };
    drag((ev) => setPan({ x: start.pan.x + ev.clientX - start.x, y: start.pan.y + ev.clientY - start.y }));
  }

  function startNodeDrag(e: React.PointerEvent, node: WfNode) {
    if (e.button !== 0) return;
    e.stopPropagation();
    setSel({ kind: "node", id: node.id });
    const p0 = toWorld(e.clientX, e.clientY);
    const origin = { x: node.x, y: node.y };
    drag((ev) => {
      const p = toWorld(ev.clientX, ev.clientY);
      const x = Math.round((origin.x + p.x - p0.x) / SNAP) * SNAP;
      const y = Math.round((origin.y + p.y - p0.y) / SNAP) * SNAP;
      setNodes((ns) => ns.map((n) => (n.id === node.id ? { ...n, x, y } : n)));
    });
  }

  function startWire(e: React.PointerEvent, node: WfNode) {
    e.stopPropagation();
    const p = toWorld(e.clientX, e.clientY);
    setWire({ from: node.id, ...p });
    drag(
      (ev) => setWire((w) => (w ? { ...w, ...toWorld(ev.clientX, ev.clientY) } : w)),
      (ev) => {
        setWire(null);
        const target = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-node]");
        const to = target?.dataset.node;
        if (!to || to === node.id || byIdRef.current.get(to)?.type === "note") return;
        setEdges((es) => (es.some((x) => x.from === node.id && x.to === to) ? es : [...es, { id: uid(), from: node.id, to }]));
      },
    );
  }

  /* ---------- editing ---------- */
  function addNode(type: NodeType) {
    const el = canvasRef.current!;
    const c = toWorld(el.getBoundingClientRect().left + el.clientWidth / 2, el.getBoundingClientRect().top + el.clientHeight / 2);
    const jitter = (nodes.length % 5) * 20;
    const node: WfNode = {
      id: uid(),
      type,
      label: NODE_TYPES[type],
      detail: "",
      x: Math.round((c.x - W / 2 + jitter) / SNAP) * SNAP,
      y: Math.round((c.y - H / 2 + jitter) / SNAP) * SNAP,
    };
    setNodes((ns) => [...ns, node]);
    setSel({ kind: "node", id: node.id });
    setTimeout(() => labelRef.current?.select(), 0);
  }

  const removeSelected = useCallback(() => {
    if (!sel) return;
    if (sel.kind === "node") {
      setNodes((ns) => ns.filter((n) => n.id !== sel.id));
      setEdges((es) => es.filter((e) => e.from !== sel.id && e.to !== sel.id));
    } else setEdges((es) => es.filter((e) => e.id !== sel.id));
    setSel(null);
  }, [sel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "Delete" || e.key === "Backspace") removeSelected();
      if (e.key === "Escape") setSel(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [removeSelected]);

  const patchNode = (id: string, patch: Partial<WfNode>) => setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, ...patch } : n)));

  /* ---------- run simulation ---------- */
  function simulate() {
    runTimers.current.forEach(clearTimeout);
    runTimers.current = [];
    const lv = levels(nodes, edges);
    setRun({});
    setRunning(true);
    lv.forEach((ids, i) => {
      runTimers.current.push(
        setTimeout(() => setRun((r) => ({ ...r, ...Object.fromEntries(ids.map((id) => [id, "running"])) })), i * 900),
        setTimeout(() => setRun((r) => ({ ...r, ...Object.fromEntries(ids.map((id) => [id, "done"])) })), i * 900 + 650),
      );
    });
    runTimers.current.push(
      setTimeout(() => {
        setRunning(false);
        toast(`Run finished · ${lv.flat().length} steps`);
      }, lv.length * 900),
    );
  }
  useEffect(() => () => runTimers.current.forEach(clearTimeout), []);

  const selectedNode = sel?.kind === "node" ? nodes.find((n) => n.id === sel.id) : undefined;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  byIdRef.current = byId;
  const linked = entries.find((e) => e.id === workflow.entryId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader wide crumbs={[{ label: "Workflows", href: "/workflows" }, { label: title || "Untitled workflow" }]}>
        <span className="hidden text-xs text-faint sm:inline">Saved automatically</span>
        <button className="btn" onClick={simulate} disabled={running || nodes.length === 0}>
          <PlayIcon size={13} className="text-accent" fill="currentColor" />
          {running ? "Running…" : "Run"}
        </button>
      </PageHeader>

      <div className="flex min-h-0 flex-1 border-t border-line bg-bg">
        {/* Canvas */}
        <div
          ref={canvasRef}
          className="canvas-grid relative min-w-0 flex-1 touch-none select-none overflow-hidden"
          style={{ backgroundPosition: `${pan.x}px ${pan.y}px`, backgroundSize: `${20 * zoom}px ${20 * zoom}px` }}
          onPointerDown={startPan}
        >
          <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
            <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1">
              {edges.map((e) => {
                const a = byId.get(e.from);
                const b = byId.get(e.to);
                if (!a || !b) return null;
                const d = edgePath(a, b);
                const isSel = sel?.kind === "edge" && sel.id === e.id;
                const flowing = run[e.from] === "done" && run[e.to] === "running";
                const done = run[e.from] === "done" && run[e.to] === "done";
                return (
                  <g key={e.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      style={{ pointerEvents: "stroke", cursor: "pointer" }}
                      onPointerDown={(ev) => {
                        ev.stopPropagation();
                        setSel({ kind: "edge", id: e.id });
                      }}
                    />
                    <path
                      d={d}
                      fill="none"
                      className={flowing ? "edge-flow" : ""}
                      stroke={isSel || flowing || done ? "var(--accent-ink)" : "var(--border-strong)"}
                      strokeWidth={isSel ? 2.5 : 1.75}
                    />
                  </g>
                );
              })}
              {wire && byId.get(wire.from) && (
                <path
                  d={edgePath(byId.get(wire.from)!, { x: wire.x, y: wire.y - H / 2 })}
                  fill="none"
                  stroke="var(--accent-ink)"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                />
              )}
            </svg>

            {nodes.map((n) => {
              const st = NODE_STYLE[n.type];
              const isSel = sel?.kind === "node" && sel.id === n.id;
              const r = run[n.id];
              return (
                <div
                  key={n.id}
                  data-node={n.id}
                  onPointerDown={(e) => startNodeDrag(e, n)}
                  onDoubleClick={() => setTimeout(() => labelRef.current?.select(), 0)}
                  className={`group absolute flex cursor-grab flex-col justify-center rounded-lg border bg-panel px-3 shadow-sm transition-[border-color,box-shadow] active:cursor-grabbing ${
                    n.type === "note" ? "border-dashed" : ""
                  } ${isSel ? "border-accent ring-2 ring-accent-soft" : r === "running" ? "border-warn" : r === "done" ? "border-ok/60" : "border-line-strong"}`}
                  style={{ left: n.x, top: n.y, width: W, height: H }}
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-muted">
                    <st.icon size={12} className={st.tint} strokeWidth={2} />
                    {NODE_TYPES[n.type]}
                    {r === "running" && <span className="ml-auto h-1.5 w-1.5 animate-ping rounded-full bg-warn" />}
                    {r === "done" && <span className="ml-auto text-ok">✓</span>}
                  </div>
                  <div className="truncate text-[13px] font-medium">{n.label || "Untitled"}</div>
                  {n.detail && <div className="truncate font-mono text-[10.5px] text-faint">{n.detail}</div>}

                  {n.type !== "note" && (
                    <>
                      <span className="absolute -left-[5px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-line-strong bg-panel" />
                      <span
                        title="Drag to connect"
                        onPointerDown={(e) => startWire(e, n)}
                        className="absolute -right-[6px] top-1/2 h-3 w-3 -translate-y-1/2 cursor-crosshair rounded-full border-2 border-line-strong bg-panel transition-colors hover:border-accent hover:bg-accent"
                      />
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Toolbar */}
          <div className="absolute left-3 top-3 flex items-center gap-0.5 rounded-lg border border-line bg-panel p-1 shadow-pop" onPointerDown={(e) => e.stopPropagation()}>
            {(Object.keys(NODE_TYPES) as NodeType[]).map((t) => {
              const st = NODE_STYLE[t];
              return (
                <button key={t} className="btn-ghost h-7 px-2 text-xs" onClick={() => addNode(t)} title={`Add ${NODE_TYPES[t].toLowerCase()} node`}>
                  <st.icon size={13} className={st.tint} />
                  <span className="hidden md:inline">{NODE_TYPES[t]}</span>
                </button>
              );
            })}
          </div>

          <div className="absolute bottom-3 left-3 flex items-center gap-0.5 rounded-lg border border-line bg-panel p-1 shadow-pop" onPointerDown={(e) => e.stopPropagation()}>
            <button className="icon-btn" onClick={() => zoomAt(1 / 1.2)} aria-label="Zoom out">
              <MinusIcon size={14} />
            </button>
            <span className="w-11 text-center font-mono text-[11px] text-muted">{Math.round(zoom * 100)}%</span>
            <button className="icon-btn" onClick={() => zoomAt(1.2)} aria-label="Zoom in">
              <PlusIcon size={14} />
            </button>
            <button className="icon-btn" onClick={fit} aria-label="Fit to screen" title="Fit to screen">
              <MaximizeIcon size={13} />
            </button>
          </div>

          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] text-muted">
              Add a node from the toolbar to start
            </div>
          )}
        </div>

        {/* Inspector */}
        <aside className="hidden w-72 shrink-0 flex-col overflow-y-auto border-l border-line bg-bg md:flex">
          {selectedNode ? (
            <div className="flex flex-col gap-4 p-4">
              <div className="text-xs font-medium text-faint">Node</div>
              <div>
                <label className="label">Label</label>
                <input
                  ref={labelRef}
                  className="input"
                  value={selectedNode.label}
                  onChange={(e) => patchNode(selectedNode.id, { label: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Type</label>
                <div className="grid grid-cols-5 gap-1">
                  {(Object.keys(NODE_TYPES) as NodeType[]).map((t) => {
                    const st = NODE_STYLE[t];
                    return (
                      <button
                        key={t}
                        title={NODE_TYPES[t]}
                        onClick={() => patchNode(selectedNode.id, { type: t })}
                        className={`flex h-8 items-center justify-center rounded-md border transition-colors ${
                          selectedNode.type === t ? "border-accent bg-accent-soft" : "border-line hover:bg-hover"
                        }`}
                      >
                        <st.icon size={14} className={st.tint} />
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="label">Command / detail</label>
                <textarea
                  className="input min-h-24 font-mono text-xs"
                  value={selectedNode.detail}
                  onChange={(e) => patchNode(selectedNode.id, { detail: e.target.value })}
                  placeholder="e.g. npm test"
                />
              </div>
              <div className="text-xs text-muted">
                {edges.filter((e) => e.to === selectedNode.id).length} in · {edges.filter((e) => e.from === selectedNode.id).length} out
              </div>
              <button className="btn text-err" onClick={removeSelected}>
                <Trash2Icon size={13} /> Delete node
              </button>
            </div>
          ) : sel?.kind === "edge" ? (
            <div className="flex flex-col gap-3 p-4">
              <div className="text-xs font-medium text-faint">Connection</div>
              <p className="text-[13px]">
                {byId.get(edges.find((e) => e.id === sel.id)?.from ?? "")?.label} → {byId.get(edges.find((e) => e.id === sel.id)?.to ?? "")?.label}
              </p>
              <button className="btn text-err" onClick={removeSelected}>
                <Trash2Icon size={13} /> Remove connection
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4 p-4">
              <div>
                <label className="label">Workflow name</label>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              {workflow.description && <p className="text-[13px] text-muted">{workflow.description}</p>}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-md border border-line p-2.5">
                  <div className="font-mono text-lg font-semibold">{nodes.length}</div>
                  <div className="text-[11px] text-muted">nodes</div>
                </div>
                <div className="rounded-md border border-line p-2.5">
                  <div className="font-mono text-lg font-semibold">{edges.length}</div>
                  <div className="text-[11px] text-muted">connections</div>
                </div>
              </div>
              {linked && (
                <div>
                  <div className="label">Project</div>
                  <Link href={`/projects/${linked.id}`} className="flex items-center gap-1.5 text-[13px] hover:text-accent">
                    <FlagIcon size={13} /> {linked.title}
                  </Link>
                </div>
              )}
              <div className="rounded-md bg-panel-2 p-3 text-xs leading-relaxed text-muted">
                <div className="mb-1 font-medium text-fg">Shortcuts</div>
                Drag a node&apos;s right handle onto another node to connect.
                <br />
                Drag the background to pan · Ctrl + scroll to zoom
                <br />
                <span className="kbd">Del</span> removes the selection
              </div>
              <button
                className="btn mt-2 text-err"
                onClick={() => {
                  if (!confirm(`Delete workflow “${title}”?`)) return;
                  deleteWorkflow(workflow.id);
                  router.push("/workflows");
                }}
              >
                <Trash2Icon size={13} /> Delete workflow
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
