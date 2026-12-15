"use client";

import {
  ArrowLeftIcon,
  CodeXmlIcon,
  CopyIcon,
  DownloadIcon,
  EraserIcon,
  FilePlusIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PencilIcon,
  PlayIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Y from "yjs";
import { ConsoleRun } from "@/components/code/ConsoleRun";
import { buildRunnable, download, zipFiles, type LogLine } from "@/components/code/files";
import { runTarget } from "@/components/code/run";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { TEMPLATE_LABELS, useRoom, type RoomInfo } from "@/lib/room";
import { toast, useTheme } from "@/lib/ui";

// CodeMirror touches the DOM on import: load it in the browser only
const CodeEditor = dynamic(() => import("@/components/code/CodeEditor").then((m) => m.CodeEditor), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse bg-hover" />,
});

type Peer = { clientId: number; name: string; color: string; id: string };
const NAME_RE = /^[\w][\w .-]{0,59}$/;

export default function CodeRoomPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const me = useMe();
  const meLite = useMemo(() => (me ? { id: me.id, name: me.name || me.username } : null), [me]);
  const theme = useTheme();
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const room = useRoom(id, meLite);
  const files = room.doc.getMap<Y.Text>("files");
  const [names, setNames] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [showRun, setShowRun] = useState(true);
  const [page, setPage] = useState<string | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [autoRun, setAutoRun] = useState(true);
  const [vscode, setVscode] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  /** Toolbar Run for console projects (Python, Java, C++…): the output panel listens to this. */
  const [consoleSignal, setConsoleSignal] = useState(0);
  /** Whether this server has a code runner for compiled languages (null while checking). */
  const [serverRunner, setServerRunner] = useState<boolean | null>(null);

  useEffect(() => {
    api<{ room: RoomInfo }>(`/api/rooms/${id}`)
      .then((r) => setInfo(r.room))
      .catch((e: Error) => setLoadError(e.message));
    api<{ server: boolean }>(`/api/rooms/${id}/run`).then(
      (r) => setServerRunner(r.server),
      () => setServerRunner(false),
    );
  }, [id]);

  // file list
  useEffect(() => {
    const update = () => setNames([...files.keys()].sort(fileOrder));
    update();
    files.observe(update);
    return () => files.unobserve(update);
  }, [files]);
  useEffect(() => {
    if (!active || !names.includes(active)) setActive(names[0] ?? null);
  }, [names, active]);

  // who's here
  useEffect(() => {
    const update = () => {
      const list: Peer[] = [];
      room.awareness.getStates().forEach((s, clientId) => {
        const u = (s as { user?: { name: string; color: string; id: string } }).user;
        if (u && clientId !== room.doc.clientID) list.push({ clientId, ...u });
      });
      setPeers(list);
    };
    update();
    room.awareness.on("change", update);
    return () => room.awareness.off("change", update);
  }, [room.awareness, room.doc]);

  const snapshot = () => Object.fromEntries([...files.entries()].map(([n, t]) => [n, t.toString()]));
  const target = useMemo(() => runTarget(names, active), [names, active]);
  const runnable = room.ready && target.kind === "web" && buildRunnable(snapshot(), active ?? "") !== null;
  const canRun = room.ready && (runnable || (target.kind === "console" && (target.lang.mode === "browser" || serverRunner !== false)));

  const run = () => {
    if (target.kind === "console") {
      setShowRun(true);
      setConsoleSignal((n) => n + 1);
      return;
    }
    const p = buildRunnable(snapshot(), active ?? "");
    setLogs([]);
    setPage(p);
    setRunKey((k) => k + 1);
    setShowRun(true);
  };

  // console output from the sandboxed preview
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const d = e.data as { __quantRun?: number; level?: LogLine["level"]; text?: string };
      if (!d || d.__quantRun !== 1) return;
      setLogs((l) => [...l.slice(-199), { level: d.level ?? "log", text: String(d.text ?? "").slice(0, 4000) }]);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  // live preview: re-run shortly after edits (web projects only)
  useEffect(() => {
    if (!room.ready || !autoRun || !runnable) return;
    let t: ReturnType<typeof setTimeout> | null = null;
    const onChange = () => {
      if (t) clearTimeout(t);
      t = setTimeout(run, 900);
    };
    run();
    room.doc.on("update", onChange);
    return () => {
      if (t) clearTimeout(t);
      room.doc.off("update", onChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.ready, autoRun, runnable]);

  const addFile = () => {
    const name = prompt("File name (e.g. utils.js)")?.trim();
    if (!name) return;
    if (!NAME_RE.test(name)) return toast("Use letters, numbers, dots, dashes and underscores.");
    if (files.has(name)) return toast("That file already exists.");
    if (files.size >= 40) return toast("A room can have up to 40 files.");
    room.doc.transact(() => files.set(name, new Y.Text()));
    setActive(name);
  };
  const removeFile = (name: string) => {
    if (files.size <= 1) return toast("A room needs at least one file.");
    if (!confirm(`Delete ${name} for everyone?`)) return;
    files.delete(name);
  };
  const renameFile = (name: string) => {
    const next = prompt("Rename file", name)?.trim();
    if (!next || next === name) return;
    if (!NAME_RE.test(next)) return toast("Use letters, numbers, dots, dashes and underscores.");
    if (files.has(next)) return toast("That file already exists.");
    const text = files.get(name)?.toString() ?? "";
    room.doc.transact(() => {
      const t = new Y.Text();
      t.insert(0, text);
      files.set(next, t);
      files.delete(name);
    });
    setActive(next);
  };

  const error = loadError ?? room.error;
  if (error && !room.ready) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <CodeXmlIcon size={30} className="mx-auto text-faint" />
        <p className="mt-3 text-[15px] font-semibold">{error}</p>
        <p className="mt-1 text-[13px] text-muted">It may have been deleted, or you don&apos;t have access.</p>
        <Link href="/code" className="btn mt-4 h-9">
          Back to code rooms
        </Link>
      </div>
    );
  }

  const text = active ? files.get(active) : undefined;
  const live = room.status === "live";

  return (
    <div className="px-3 pb-3 pt-4 lg:px-6">
    <div className="mx-auto flex h-[calc(100dvh-104px)] max-w-[1600px] flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-pop">
      {/* header */}
      <div className="flex min-h-12 flex-wrap items-center gap-2 border-b border-line px-3 py-1.5 sm:px-4">
        <Link href={info?.conv ? `/chat?c=${info.conv.id}` : info?.community ? `/communities/${info.community.slug}` : "/code"} className="icon-btn" aria-label="Back">
          <ArrowLeftIcon size={16} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-[14.5px] font-semibold">{info?.title ?? "Code room"}</h1>
            {info?.isOwner && (
              <button
                className="icon-btn h-6 w-6"
                aria-label="Rename room"
                onClick={async () => {
                  const title = prompt("Rename room", info.title)?.trim();
                  if (!title) return;
                  await api(`/api/rooms/${id}`, { method: "PATCH", body: { title } }).catch((e: Error) => toast(e.message));
                  setInfo({ ...info, title });
                }}
              >
                <PencilIcon size={12} />
              </button>
            )}
          </div>
          <p className="truncate text-[11.5px] text-muted">
            {TEMPLATE_LABELS[info?.tech ?? ""] ?? ""}
            {info?.conv ? ` · shared in ${info.conv.type === "dm" ? "a chat" : info.conv.name || "a group"}` : info?.community ? ` · ${info.community.name}` : " · private"}
          </p>
        </div>

        <span className="flex items-center gap-1.5 text-[12px] text-muted" title={live ? "Connected" : room.status === "offline" ? "Reconnecting…" : "Connecting…"}>
          <span className={`h-2 w-2 rounded-full ${live ? "bg-ok" : room.status === "offline" ? "bg-err" : "bg-warn"}`} />
          <span className="max-sm:hidden">{live ? "Live" : room.status === "offline" ? "Reconnecting" : "Connecting"}</span>
        </span>
        <div className="flex -space-x-1.5">
          {peers.slice(0, 5).map((p) => (
            <span key={p.clientId} title={p.name} className="grid h-7 w-7 place-items-center rounded-full border-2 border-panel text-[11px] font-bold text-white" style={{ background: p.color }}>
              {p.name.slice(0, 1).toUpperCase()}
            </span>
          ))}
          {peers.length > 5 && <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-panel bg-hover text-[10.5px] font-semibold">+{peers.length - 5}</span>}
        </div>

        <button
          className="btn h-8 px-2.5 text-[12.5px]"
          disabled={!canRun}
          onClick={run}
          title={canRun ? (target.kind === "console" ? `Run ${target.entry}` : "Run") : "This project runs on your computer: download it or open it in VS Code"}
        >
          <PlayIcon size={14} /> <span className="max-sm:hidden">Run</span>
        </button>
        <button className="icon-btn" onClick={() => setShowRun((v) => !v)} aria-label={showRun ? "Hide preview" : "Show preview"} title={showRun ? "Hide preview" : "Show preview"}>
          {showRun ? <PanelRightCloseIcon size={16} /> : <PanelRightOpenIcon size={16} />}
        </button>
        <button className="icon-btn" aria-label="Download project" title="Download project (.zip)" disabled={!room.ready} onClick={() => download(zipFiles(snapshot()), `${slug(info?.title ?? "project")}.zip`)}>
          <DownloadIcon size={16} />
        </button>
        <button className="btn h-8 px-2.5 text-[12.5px] max-md:hidden" onClick={() => setVscode(true)}>
          <VsCodeMark /> VS Code
        </button>
        <button
          className="icon-btn"
          aria-label="Copy link"
          title="Copy link"
          onClick={() => {
            void navigator.clipboard.writeText(location.href);
            toast(info?.conv || info?.community ? "Link copied" : "Link copied. Share the room in a chat so others can open it.");
          }}
        >
          <CopyIcon size={15} />
        </button>
        {info?.isOwner && (
          <button
            className="icon-btn text-err"
            aria-label="Delete room"
            title="Delete room"
            onClick={async () => {
              if (!confirm("Delete this room and all its files for everyone?")) return;
              await api(`/api/rooms/${id}`, { method: "DELETE" }).catch((e: Error) => toast(e.message));
              router.push("/code");
            }}
          >
            <Trash2Icon size={15} />
          </button>
        )}
      </div>

      {room.error && room.ready && <p className="border-b border-line bg-hover px-4 py-1.5 text-[12.5px] text-err">{room.error}</p>}

      <div className={`grid min-h-0 flex-1 ${showRun ? "grid-rows-[minmax(0,1fr)_minmax(0,40%)] lg:grid-cols-[minmax(0,1fr)_minmax(320px,42%)] lg:grid-rows-1" : ""}`}>
        {/* editor */}
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="flex h-9 shrink-0 items-stretch overflow-x-auto border-b border-line">
            {names.map((n) => (
              <div
                key={n}
                className={`group flex shrink-0 items-center gap-1 border-r border-line pl-3 pr-1.5 text-[12.5px] ${n === active ? "bg-panel font-semibold text-fg" : "text-muted hover:text-fg"}`}
                style={n === active ? { boxShadow: "inset 0 -2px 0 var(--accent)" } : undefined}
              >
                <button className="h-full" onClick={() => setActive(n)} onDoubleClick={() => renameFile(n)} title="Double-click to rename">
                  {n}
                </button>
                <button className="grid h-5 w-5 place-items-center rounded opacity-0 hover:bg-hover group-hover:opacity-100 focus:opacity-100" aria-label={`Delete ${n}`} onClick={() => removeFile(n)}>
                  <XIcon size={11} />
                </button>
              </div>
            ))}
            <button className="grid w-9 shrink-0 place-items-center text-muted hover:text-fg" aria-label="New file" title="New file" onClick={addFile} disabled={!room.ready}>
              <FilePlusIcon size={14} />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            {!room.ready ? (
              <div className="h-full animate-pulse bg-hover" />
            ) : text && active ? (
              <CodeEditor key={active} text={text} awareness={room.awareness} name={active} dark={theme === "dev"} />
            ) : (
              <p className="p-6 text-[13px] text-muted">No files. Add one to start.</p>
            )}
          </div>
        </div>

        {/* preview + console */}
        {showRun && (
          <div className="flex min-h-0 min-w-0 flex-col border-line max-lg:border-t lg:border-l">
            {target.kind !== "console" && (
              <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-3 text-[12px]">
                <span className="font-semibold">Preview</span>
                <label className="ml-auto flex items-center gap-1.5 text-muted">
                  <input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} /> Auto-run
                </label>
              </div>
            )}
            {target.kind === "console" ? (
              <ConsoleRun
                key={target.lang.mode}
                roomId={id}
                entry={target.entry}
                lang={target.lang}
                getFiles={snapshot}
                runSignal={consoleSignal}
                serverAvailable={serverRunner}
                onDownload={() => download(zipFiles(snapshot()), `${slug(info?.title ?? "project")}.zip`)}
                onVscode={() => setVscode(true)}
              />
            ) : runnable ? (
              <>
                <iframe
                  key={runKey}
                  ref={frame}
                  title="Preview"
                  className="min-h-0 flex-1 bg-white"
                  sandbox="allow-scripts allow-modals"
                  srcDoc={page ?? ""}
                />
                <div className="flex h-[38%] min-h-[90px] flex-col border-t border-line">
                  <div className="flex h-8 shrink-0 items-center justify-between px-3 text-[12px]">
                    <span className="font-semibold">Console</span>
                    <button className="icon-btn h-6 w-6" aria-label="Clear console" onClick={() => setLogs([])}>
                      <EraserIcon size={12} />
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto px-3 pb-2 font-mono text-[12px]">
                    {logs.length === 0 ? (
                      <p className="text-faint">console.log output appears here.</p>
                    ) : (
                      logs.map((l, i) => (
                        <pre key={i} className={`whitespace-pre-wrap break-words border-b border-line py-0.5 ${l.level === "error" ? "text-err" : l.level === "warn" ? "text-warn" : ""}`}>
                          {l.text}
                        </pre>
                      ))
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="grid flex-1 place-items-center p-6 text-center">
                <div className="max-w-xs">
                  <p className="text-[13.5px] font-semibold">Runs on your computer</p>
                  <p className="mt-1 text-[12.5px] text-muted">
                    Open a code file to run it: web pages, JavaScript, TypeScript, Python and SQL run in the browser; Java, C, C++, Go, Rust and more run on the code runner. Files like this one can be downloaded or opened in VS Code.
                  </p>
                  <div className="mt-3 flex justify-center gap-2">
                    <button className="btn h-8 text-[12.5px]" onClick={() => download(zipFiles(snapshot()), `${slug(info?.title ?? "project")}.zip`)}>
                      <DownloadIcon size={14} /> Download
                    </button>
                    <button className="btn h-8 text-[12.5px]" onClick={() => setVscode(true)}>
                      <VsCodeMark /> VS Code
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

    </div>
      {vscode && <VsCodeDialog onClose={() => setVscode(false)} onDownload={() => download(zipFiles(snapshot()), `${slug(info?.title ?? "project")}.zip`)} />}
    </div>
  );
}

const ORDER = ["html", "css", "js", "ts", "py", "java", "cpp", "sql", "md"];
function fileOrder(a: string, b: string) {
  const ea = ORDER.indexOf(a.split(".").pop() ?? "");
  const eb = ORDER.indexOf(b.split(".").pop() ?? "");
  return (ea < 0 ? 99 : ea) - (eb < 0 ? 99 : eb) || a.localeCompare(b);
}
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";

function VsCodeMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M17.6 2.2 9.3 9.8 4.6 6.2 2.6 7.2v9.6l2 1 4.7-3.6 8.3 7.6 3.8-1.8V4zM4.7 14.6V9.4L7.3 12zm12.6 1.8L12.4 12l4.9-4.4z" />
    </svg>
  );
}

function VsCodeDialog({ onClose, onDownload }: { onClose: () => void; onDownload: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-overlay p-4 pt-[10vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu-enter w-full max-w-md rounded-2xl border border-line-strong bg-panel shadow-pop" role="dialog" aria-label="Work in VS Code">
        <div className="flex h-12 items-center justify-between border-b border-line px-5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <VsCodeMark /> Work in VS Code
          </h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon size={15} />
          </button>
        </div>
        <ol className="list-decimal space-y-2.5 p-5 pl-9 text-[13px]">
          <li>
            <button className="font-semibold text-accent underline" onClick={onDownload}>
              Download the project
            </button>{" "}
            and unzip it.
          </li>
          <li>
            In VS Code, choose <b>File → Open Folder…</b> and pick the folder. Run it from the built-in terminal.
          </li>
          <li>
            To keep coding live with friends inside VS Code, use the free <b>Live Share</b> extension and share its link in your Quant chat.
          </li>
        </ol>
        <p className="border-t border-line px-5 py-3 text-[12px] text-muted">Changes made in VS Code stay on your computer. Paste them back here to share them with the room.</p>
      </div>
    </div>
  );
}
